// Ce que la répétition de l'essai réel a appris (6 décembre 2026, modèle léger, bac à sable allumé) :
// la session neuve vérifiait d'abord les fichiers à la main, puis coupait la réponse de « reprendre ».
// La commande fait donc elle-même les contrôles, le dit, et se relance sans dégât. Tranche P6.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, ecrireRapport, lireEtat, projet } from './outils.mjs';
import { blocRegle, texteReveil } from '../scripts/lib/passation.mjs';

const ENV = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '1', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '', CLAUDE_CODE_ENTRYPOINT: 'cli' };
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { ...ENV, ...env } });
const trace = (d) => readFileSync(join(d, 'projet', 'journal', 'passations.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

function conversation(jetons) {
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  writeFileSync(f, JSON.stringify({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: jetons - 10, output_tokens: 10 } } }) + '\n');
  return f;
}
function valider(d, id) {
  assert.equal(appforge(d, ['taches', 'demarrer', id]).code, 0);
  ecrireRapport(d, id);
  assert.equal(appforge(d, ['taches', 'valider', id]).code, 0);
}
/** Un projet en construction, avec une note de passation écrite après T-01 par la session A. */
function avecNote() {
  const d = projet();
  pass(d, ['accord', 'oui']);
  valider(d, 'T-01');
  assert.match(pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000) }).out, /^DÉCISION : PASSATION/m);
  return d;
}
const B = { CLAUDE_CODE_SESSION_ID: 'session-b' };

test('reprendre : la commande annonce les contrôles qu\'elle a faits elle-même', () => {
  const d = avecNote();
  const r = pass(d, ['reprendre'], B);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Contrôles faits par cette commande/);
  assert.match(r.out, /accord de la personne/);
  assert.match(r.out, /état du projet n'a pas changé depuis la note/);
  assert.match(r.out, /===== Procédure : \/plugin-appforge:construire =====/);
});

test('reprendre : relancée par la même session, elle réaffiche la même réponse sans rien changer', () => {
  const d = avecNote();
  const r1 = pass(d, ['reprendre'], B);
  const avant = lireEtat(d).passation.note;
  const r2 = pass(d, ['reprendre'], B);
  assert.equal(r2.code, 0, r2.err);
  assert.equal(r2.out, r1.out);
  assert.deepEqual(lireEtat(d).passation.note, avant);
  assert.equal(trace(d).filter((e) => e.evenement === 'reprise').length, 1, 'une seule reprise dans la trace');
  // Une autre session, elle, n'a rien à reprendre.
  const r3 = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-c' });
  assert.notEqual(r3.code, 0);
  assert.match(r3.err, /Aucune passation en attente/);
});

test('reprendre : si le projet a avancé depuis la note, rien n\'est lancé et la note est abandonnée', () => {
  const d = avecNote();
  valider(d, 'T-02'); // quelqu'un a continué entre-temps, sans passer par la note
  const r = pass(d, ['reprendre'], B);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /ne correspond plus à l'état du projet/);
  assert.match(r.out, /Rien n'est lancé/);
  assert.doesNotMatch(r.out, /===== Procédure/);
  assert.equal(lireEtat(d).passation.note.statut, 'annulee');
  assert.ok(trace(d).some((e) => e.evenement === 'annulee'));
  assert.notEqual(pass(d, ['reprendre'], B).code, 0);
});

test('règle du projet et réveil : la commande se lance telle quelle, en premier, et contrôle elle-même', () => {
  const regle = blocRegle();
  assert.match(regle, /telle quelle/);
  assert.match(regle, /avant toute autre action/);
  assert.match(regle, /contrôle elle-même/);
  assert.match(regle, /toute sa réponse/);
  const reveil = texteReveil({ ecrite_le: new Date().toISOString(), motif: 'etape' }, 'startup');
  assert.match(reveil, /contrôle elle-même/);
  assert.match(reveil, /appforge passation reprendre/);
});

// Vu au grand essai (6 décembre 2026) : dans un dossier tout neuf, la première conversation démarre avant que
// le projet existe. Le hook de démarrage n'a donc rien pu noter, et la taille de la conversation était
// « indisponible » : la fin de l'interview n'aurait jamais donné de passation.
test('première conversation d\'un projet neuf : l\'enregistrement est retrouvé par l\'identifiant de la session', async () => {
  const { mkdirSync } = await import('node:fs');
  const d = projet({ plan: null }); // pas de projet/journal/session.json
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  const config = dossierTemp('appforge-claude-');
  const rep = join(config, 'projects', 'un-nom-de-dossier-quelconque');
  mkdirSync(rep, { recursive: true });
  writeFileSync(join(rep, 'session-neuve.jsonl'), JSON.stringify({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: 90_000, output_tokens: 10 } } }) + '\n');
  const env = { CLAUDE_CODE_SESSION_ID: 'session-neuve', CLAUDE_CONFIG_DIR: config, APPFORGE_TRANSCRIPT: undefined }; // variable absente, comme en vrai
  pass(d, ['accord', 'oui'], env);
  assert.match(pass(d, ['mesure'], env).out, /90\D?010 jetons/);
  assert.match(pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], env).out, /^DÉCISION : PASSATION/m);
  // Un identifiant inconnu, ou farfelu : taille indisponible, sans erreur.
  assert.match(pass(d, ['mesure'], { ...env, CLAUDE_CODE_SESSION_ID: 'inconnue' }).out, /indisponible/);
  assert.match(pass(d, ['mesure'], { ...env, CLAUDE_CODE_SESSION_ID: '../../etc/passwd' }).out, /indisponible/);
});

// Vu au grand essai : quand le lanceur rouvre Claude pour la première fois dans un dossier, Claude Code demande
// lui-même si le dossier est de confiance (une fois par dossier). Le plugin ne répond pas à la place de la personne :
// il lui affiche le geste, et dit quoi faire si Claude s'est refermé avant de reprendre.
const { lancer, PLUGIN } = await import('./outils.mjs');
const ATELIER = join(PLUGIN, 'scripts', 'atelier.mjs');
const FAUX_ATELIER = join(PLUGIN, 'tests', 'faux-claude-atelier.mjs');
const ENV_TERMINAL = { APPFORGE_CLAUDE: FAUX_ATELIER, APPFORGE_ATELIER_INTERVALLE_MS: '40', APPFORGE_ATELIER_PAUSE_MS: '0', CLAUDECODE: '', CLAUDE_CODE_SESSION_ID: '', CLAUDE_CODE_ENTRYPOINT: '', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '' };
const atelier = (d, env = {}) => lancer(d, process.execPath, [ATELIER, d], { env: { ...ENV_TERMINAL, ...env }, timeout: 30_000 });
const dossierClaude = (projets) => {
  const c = dossierTemp('appforge-claude-');
  writeFileSync(join(c, '.claude.json'), JSON.stringify({ projects: projets }));
  return c;
};

test('lanceur : avant de rouvrir Claude dans un dossier pas encore « de confiance », il affiche le geste à faire', () => {
  const d = projet();
  writeFileSync(join(d, 'faux-atelier.json'), JSON.stringify({ plan: ['passation', 'quitter'] }));
  const r = atelier(d, { CLAUDE_CONFIG_DIR: dossierClaude({}) });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out + r.err, /Yes, I trust this folder/);
  assert.match(r.out + r.err, /une seule fois/);
});

test('lanceur : dossier déjà « de confiance » → aucun message en plus', () => {
  const d = projet();
  writeFileSync(join(d, 'faux-atelier.json'), JSON.stringify({ plan: ['passation', 'quitter'] }));
  const r = atelier(d, { CLAUDE_CONFIG_DIR: dossierClaude({ [d]: { hasTrustDialogAccepted: true } }) });
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out + r.err, /trust this folder/);
});

test('lanceur : si Claude se referme alors qu\'une note attend encore, il dit que rien n\'est perdu et quoi faire', () => {
  const d = avecNote(); // une note en attente, que la session relancée ne reprend pas
  writeFileSync(join(d, 'faux-atelier.json'), JSON.stringify({ plan: ['passation', 'quitter'] }));
  const r = atelier(d, { CLAUDE_CONFIG_DIR: dossierClaude({ [d]: { hasTrustDialogAccepted: true } }) });
  assert.match(r.err, /passation attend encore/);
  assert.match(r.err, /Rien n'est perdu/);
  assert.match(r.err, /\.\/atelier/);
  // Sans note en attente, rien de tel.
  const e = projet();
  writeFileSync(join(e, 'faux-atelier.json'), JSON.stringify({ plan: ['passation', 'quitter'] }));
  assert.doesNotMatch(atelier(e, { CLAUDE_CONFIG_DIR: dossierClaude({ [e]: { hasTrustDialogAccepted: true } }) }).err, /passation attend encore/);
});

test('accord oui : la personne est prévenue de la question de confiance posée par Claude Code à la première réouverture', () => {
  const d = projet({ plan: null });
  const r = pass(d, ['accord', 'oui']);
  assert.match(r.out, /Yes, I trust this folder/);
  assert.match(r.out, /une seule fois/);
});

// Mesuré au grand essai, avec le modèle habituel du poste : une session neuve pèse 42 000 jetons à sa première
// réponse, et 61 000 une fois la reprise faite. Un seuil fixe de 60 000 donnerait une passation à chaque point,
// même sans travail. Sans réglage du projet, le seuil s'adapte donc au poids de la session à son démarrage.
const { decider, MARGES, mesurerDepart, seuilPour } = await import('../scripts/lib/passation.mjs');
function conversationEnDeux(depart, maintenant) {
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  const ligne = (n, id) => JSON.stringify({ type: 'assistant', isSidechain: false, message: { id, role: 'assistant', usage: { input_tokens: n - 10, output_tokens: 10 } } });
  writeFileSync(f, [JSON.stringify({ type: 'user', message: { role: 'user', content: 'bonjour' } }), ligne(depart, 'm1'), ligne(depart, 'm1'), JSON.stringify({ type: 'assistant', isSidechain: true, message: { id: 'a1', usage: { input_tokens: 5, output_tokens: 5 } } }), ligne(maintenant, 'm2')].join('\n') + '\n');
  return f;
}

test('seuils : le seuil de départ s\'adapte au poids de la session à son démarrage ; un réglage du projet prime', () => {
  assert.deepEqual(MARGES, { etape: 60_000, construction: 100_000 });
  const etat = { etape: 'maquette', passation: { accord: true } };
  assert.equal(seuilPour(etat, 'etape'), 60_000); // poids de départ inconnu : le seuil de départ, tel quel
  assert.equal(seuilPour(etat, 'etape', 42_000), 102_000);
  assert.equal(seuilPour(etat, 'construction', 42_000), 150_000);
  assert.equal(seuilPour(etat, 'construction', 70_000), 170_000);
  assert.equal(seuilPour({ passation: { seuils: { etape: 45_000 } } }, 'etape', 42_000), 45_000);
  const base = { etat, taches: { verrouille: false, tranches: [], jalons: [] }, atelier: true, pilote: false, motif: 'etape' };
  assert.equal(decider({ ...base, jetons: 90_000, plancher: 42_000 }).action, 'enchainer');
  assert.equal(decider({ ...base, jetons: 102_000, plancher: 42_000 }).action, 'passation');
});

test('mesure du départ : la première réponse de la conversation ; inconnue s\'il n\'y a qu\'une réponse, ou si elle est déjà énorme', () => {
  assert.equal(mesurerDepart(conversationEnDeux(42_000, 90_000)), 42_000);
  assert.equal(mesurerDepart(conversation(200_000)), null); // une seule réponse : rien à comparer
  assert.equal(mesurerDepart(conversationEnDeux(300_000, 320_000)), null); // conversation reprise, déjà lourde : pas un départ
  assert.equal(mesurerDepart('/nulle/part'), null);
});

test('point : avec une session partie de 42 000 jetons, on enchaîne à 90 000 et on passe la main à 110 000', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  pass(d, ['accord', 'oui']);
  assert.match(pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversationEnDeux(42_000, 90_000) }).out, /^DÉCISION : ENCHAINER/m);
  const lourde = { APPFORGE_TRANSCRIPT: conversationEnDeux(42_000, 110_000) };
  assert.match(pass(d, ['mesure'], lourde).out, /110\D?000 jetons.*42\D?000.*102\D?000/s);
  assert.match(pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], lourde).out, /^DÉCISION : PASSATION/m);
  assert.equal(lireEtat(d).passation.note.seuil, 102_000);
});

// Vu au grand essai : avant de reprendre, la session neuve relit plusieurs fichiers entiers pour vérifier
// (16 000 jetons). Une commande courte lui montre la même chose, sans rien changer.
test('lire : montre, sans rien changer, la note, l\'accord, la présence de la règle et si le projet a bougé', () => {
  const d = avecNote();
  const avant = readFileSync(join(d, 'projet', 'etat.json'), 'utf8');
  const r = pass(d, ['lire'], B);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /T-01 validée\./);
  assert.match(r.out, /Accord de la personne : enregistré/);
  assert.match(r.out, /Règle de reprise : présente dans AGENTS\.md/);
  assert.match(r.out, /État du projet : inchangé depuis la note/);
  assert.equal(readFileSync(join(d, 'projet', 'etat.json'), 'utf8'), avant, 'rien n\'est modifié');
  valider(d, 'T-02');
  assert.match(pass(d, ['lire'], B).out, /État du projet : il a changé depuis la note/);
  // Le réveil et la règle citent cette commande.
  assert.match(texteReveil({ ecrite_le: new Date().toISOString(), motif: 'etape' }, 'startup'), /appforge passation lire/);
  assert.match(blocRegle(), /appforge passation lire/);
});

// Vu en vrai le 6 décembre 2026 (modèle léger, Claude ouvert sans le lanceur) : après /clear, la session s'est
// réveillée mais a demandé « voulez-vous que je reprenne ? ». Le réveil dit donc aussi le fait qui compte :
// c'est la personne qui vient de vider la conversation, comme la session d'avant le lui avait proposé.
test('réveil après /clear : le texte rappelle le geste que la personne vient de faire', () => {
  const note = { ecrite_le: new Date().toISOString(), motif: 'etape', mode: 'clear' };
  const apresClear = texteReveil(note, 'clear');
  assert.match(apresClear, /la personne vient de taper \/clear/);
  assert.match(apresClear, /lui a proposé/);
  assert.match(apresClear, /pas de la personne/); // le message lui-même reste celui du hook
  assert.doesNotMatch(texteReveil(note, 'startup'), /vient de taper \/clear/);
  // Note destinée au lanceur, mais la personne a vidé la conversation elle-même : on dit seulement ce fait.
  const lanceur = texteReveil({ ...note, mode: 'lanceur' }, 'clear');
  assert.match(lanceur, /la personne vient de taper \/clear/);
  assert.doesNotMatch(lanceur, /lui a proposé/);
  assert.match(blocRegle(), /Quand la personne tape `\/clear`/);
});
