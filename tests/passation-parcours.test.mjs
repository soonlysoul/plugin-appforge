// Le parcours enchaîné : chaque étape déclare son point de passation, la règle de reprise est écrite
// dans les règles du projet, et la session neuve a les autorisations qu'il lui faut.
// Tranche P4 du chantier « passation ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, lancer, lireEtat, PLUGIN, projet } from './outils.mjs';

const ENV = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '', CLAUDE_CODE_ENTRYPOINT: 'cli' };
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { ...ENV, ...env } });
const skill = (nom) => readFileSync(join(PLUGIN, 'skills', nom, 'SKILL.md'), 'utf8');
const lire = (d, f) => readFileSync(join(d, f), 'utf8');
const DEBUT = '<!-- appforge:passation:debut';
const FIN = '<!-- appforge:passation:fin -->';
const blocs = (texte) => texte.split(DEBUT).length - 1;

function conversation(jetons) {
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  writeFileSync(f, JSON.stringify({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: jetons - 10, output_tokens: 10 } } }) + '\n');
  return f;
}

// ---------- Les consignes des étapes ----------

test('chaque étape du parcours déclare son point de passation', () => {
  for (const nom of ['creer', 'maquette', 'planifier']) assert.match(skill(nom), /appforge passation point --motif etape --fait "/, nom);
  const construire = skill('construire');
  for (const motif of ['construction', 'jalon', 'verdict']) assert.match(construire, new RegExp(`appforge passation point --motif ${motif} --fait "`), motif);
  const modifier = skill('modifier');
  assert.equal(modifier.split('appforge passation point --motif modification --fait "').length - 1, 2, 'la voie rapide et le parcours complet');
});

test('plus aucune fin d\'étape ne demande à la personne de taper la commande suivante', () => {
  assert.doesNotMatch(skill('creer'), /N'enchaîne pas sur la maquette/);
  assert.doesNotMatch(skill('maquette'), /Ne la lance pas toi-même/);
  assert.doesNotMatch(skill('planifier'), /Ne lance pas la construction toi-même/);
  // La question de validation prévient : après un oui, la suite démarre.
  for (const nom of ['creer', 'maquette', 'planifier']) assert.match(skill(nom), /si elle dit oui, la suite démarre/i, nom);
  // Et chaque consigne dit de faire ce que la commande répond, rien de plus.
  for (const nom of ['creer', 'maquette', 'planifier', 'construire', 'modifier']) assert.match(skill(nom), /fais exactement ce que la commande répond/i, nom);
});

test('les commandes lourdes ne se déclenchent toujours pas par une phrase anodine', () => {
  for (const nom of ['maquette', 'planifier', 'construire', 'pilote']) assert.match(skill(nom), /^disable-model-invocation: true$/m, nom);
  // Reprendre après une coupure : on propose, on ne construit pas. Après une passation : on suit la note.
  const reprendre = skill('reprendre');
  assert.match(reprendre, /Passation en attente/);
  assert.match(reprendre, /appforge passation reprendre/);
  assert.match(reprendre, /Ne lance pas la suite toi-même/);
});

test('aide : le lanceur et l\'enchaînement des étapes sont expliqués ; la fiche « passation » existe', () => {
  assert.match(skill('aide'), /\.\/atelier/);
  const r = appforge(dossierTemp(), ['doc', 'passation']);
  assert.equal(r.code, 0, r.err);
  for (const mot of ['ACCORD', 'ENCHAINER', 'CONTINUER', 'PASSATION', 'PROPOSER', 'PILOTE']) assert.match(r.out, new RegExp(mot), mot);
});

// ---------- La règle de reprise dans les règles du projet ----------

test('accord oui, projet sans AGENTS.md : la règle est écrite dans un AGENTS.md provisoire, importé par CLAUDE.md', () => {
  const d = projet({ plan: null });
  assert.equal(existsSync(join(d, 'AGENTS.md')), false);
  assert.equal(pass(d, ['accord', 'oui']).code, 0);
  const agents = lire(d, 'AGENTS.md');
  assert.equal(blocs(agents), 1);
  assert.ok(agents.includes(FIN));
  assert.match(agents, /## Passation/);
  assert.match(agents, /appforge passation reprendre/);
  assert.match(agents, /pas de la personne/);
  assert.match(agents, /Sans « Passation en attente », rien ne démarre seul/);
  assert.match(lire(d, 'CLAUDE.md'), /^@AGENTS\.md$/m);
  // Deux fois de suite : toujours une seule rubrique.
  pass(d, ['accord', 'oui']);
  assert.equal(blocs(lire(d, 'AGENTS.md')), 1);
});

test('accord oui, projet avec ses règles : la rubrique est ajoutée sans toucher au reste ; accord non la retire', () => {
  const d = projet({ plan: null });
  writeFileSync(join(d, 'AGENTS.md'), '# Mon appli\n\nRègle de la maison : toujours tutoyer.\n');
  writeFileSync(join(d, 'CLAUDE.md'), '@AGENTS.md\n\nNote personnelle.\n');
  pass(d, ['accord', 'oui']);
  const agents = lire(d, 'AGENTS.md');
  assert.ok(agents.startsWith('# Mon appli\n\nRègle de la maison : toujours tutoyer.\n'));
  assert.equal(blocs(agents), 1);
  assert.equal(lire(d, 'CLAUDE.md'), '@AGENTS.md\n\nNote personnelle.\n');
  pass(d, ['accord', 'non']);
  assert.equal(lire(d, 'AGENTS.md'), '# Mon appli\n\nRègle de la maison : toujours tutoyer.\n');
  assert.equal(lireEtat(d).passation.accord, false);
});

test('au moment du plan, le AGENTS.md provisoire est remplacé par le modèle complet, rubrique « Passation » gardée', () => {
  const d = projet({ plan: null });
  pass(d, ['accord', 'oui']);
  const r = appforge(d, ['etat', 'modele', 'AGENTS.md']);
  assert.match(r.out, /Créé depuis le modèle/);
  const agents = lire(d, 'AGENTS.md');
  assert.match(agents, /\{\{NOM\}\}/); // le modèle complet, à remplir par la procédure du plan
  assert.match(agents, /Une tranche à la fois/);
  assert.equal(blocs(agents), 1);
  // Une fois rempli, il n'est plus jamais écrasé.
  writeFileSync(join(d, 'AGENTS.md'), agents.replace('{{NOM}}', 'Carnet'));
  assert.match(appforge(d, ['etat', 'modele', 'AGENTS.md']).out, /Déjà présent, non modifié/);
  assert.match(lire(d, 'AGENTS.md'), /# Carnet/);
});

test('modèle AGENTS.md : la rubrique « Passation » n\'y est que si la personne a donné son accord', () => {
  const sans = projet({ plan: null });
  appforge(sans, ['etat', 'modele', 'AGENTS.md']);
  assert.equal(blocs(lire(sans, 'AGENTS.md')), 0);
  // Accord donné alors que les règles existent déjà, puis fichier supprimé et recréé depuis le modèle.
  const avec = projet({ plan: null });
  pass(avec, ['accord', 'oui']);
  rmSync(join(avec, 'AGENTS.md'));
  appforge(avec, ['etat', 'modele', 'AGENTS.md']);
  assert.equal(blocs(lire(avec, 'AGENTS.md')), 1);
});

test('démarrage de session : la rubrique est remise si elle manque et que l\'accord est donné', () => {
  const hook = (d) => lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'session-start.mjs')], { input: JSON.stringify({ cwd: d, source: 'startup', session_id: 's1', transcript_path: '/x' }), env: { ...ENV, CLAUDE_PROJECT_DIR: d } });
  const d = projet({ plan: null });
  pass(d, ['accord', 'oui']);
  writeFileSync(join(d, 'AGENTS.md'), '# Mon appli\n');
  hook(d);
  assert.equal(blocs(lire(d, 'AGENTS.md')), 1);
  assert.ok(lire(d, 'AGENTS.md').startsWith('# Mon appli\n'));
  const refus = projet({ plan: null });
  pass(refus, ['accord', 'non']);
  writeFileSync(join(refus, 'AGENTS.md'), '# Mon appli\n');
  hook(refus);
  assert.equal(lire(refus, 'AGENTS.md'), '# Mon appli\n');
});

// ---------- Les autorisations dont la session neuve a besoin avant le plan ----------

test('accord oui : les quelques commandes des étapes suivantes sont autorisées d\'avance dans le projet, et la question le dit', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  const q = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  assert.match(q.out, /^DÉCISION : ACCORD/m);
  assert.match(q.out, /autorise/);
  const avant = JSON.parse(lire(d, '.claude/settings.json')).permissions.allow;
  assert.ok(!avant.includes('Bash(git commit *)'));
  pass(d, ['accord', 'oui']);
  const apres = JSON.parse(lire(d, '.claude/settings.json')).permissions.allow;
  for (const regle of ['Bash(appforge *)', 'Edit(/projet/**)', 'Bash(git add *)', 'Bash(git commit *)', 'Bash(git status*)', 'Edit(/**)']) assert.ok(apres.includes(regle), regle);
  assert.equal(new Set(apres).size, apres.length, 'pas de doublon');
  // Jamais plus que ce que le réglage complet du plan autorise.
  const modele = JSON.parse(readFileSync(join(PLUGIN, 'templates', 'settings.json'), 'utf8')).permissions;
  const couvert = (r) => modele.allow.includes(r) || (r === 'Edit(/projet/**)' && modele.allow.includes('Edit(/**)')) || (r.startsWith('Bash(npm install') && modele.allow.includes('Bash(npm *)')) || (r.startsWith('Bash(npx playwright') && modele.allow.includes('Bash(npx *)'));
  for (const regle of apres) assert.ok(couvert(regle), `${regle} dépasse le réglage complet`);
  for (const regle of apres) assert.ok(!modele.ask.includes(regle) && !modele.deny.includes(regle), regle);
});

test('accord non : aucune autorisation ajoutée', () => {
  const d = projet({ plan: null });
  const avant = lire(d, '.claude/settings.json');
  pass(d, ['accord', 'non']);
  assert.equal(lire(d, '.claude/settings.json'), avant);
});

// ---------- Enchaîner dans la même procédure ----------

test('point « jalon » ou « verdict », conversation légère : on continue la procédure en cours, sans la réafficher', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  for (const motif of ['jalon', 'verdict']) {
    const r = pass(d, ['point', '--motif', motif, '--fait', 'x'], { APPFORGE_TRANSCRIPT: conversation(20_000) });
    assert.match(r.out, /^DÉCISION : ENCHAINER/m, motif);
    assert.match(r.out, /continue/i, motif);
    assert.doesNotMatch(r.out, /appforge passation reprendre/, motif);
  }
  // Pour un changement d'étape, la procédure suivante s'affiche par « reprendre ».
  const e = projet({ plan: null });
  appforge(e, ['etat', 'etape', 'maquette']);
  pass(e, ['accord', 'oui']);
  assert.match(pass(e, ['point', '--motif', 'etape', '--fait', 'x'], { APPFORGE_TRANSCRIPT: conversation(20_000) }).out, /appforge passation reprendre/);
});
