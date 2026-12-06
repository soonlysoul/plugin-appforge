// La passation avec le reste du plugin : pilote automatique, limite d'usage, compteurs de la boucle,
// plan verrouillé, garde-fichiers, retour en arrière. Tranche P5 du chantier « passation ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, ecrireRapport, lancer, lireEtat, lireTaches, PLUGIN, projet } from './outils.mjs';
import { doitReveiller } from '../scripts/lib/passation.mjs';
import { refusCommande, refusFichier } from '../scripts/hooks/garde-fichiers.mjs';

const ENV = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '', CLAUDE_CODE_ENTRYPOINT: 'cli', APPFORGE_REVEIL_DELAI_MS: '0' };
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { ...ENV, ...env } });
const hook = (nom, d, entree, env = {}) => lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', nom)], { input: JSON.stringify({ cwd: d, ...entree }), env: { ...ENV, CLAUDE_PROJECT_DIR: d, ...env }, timeout: 20_000 });
const note = (d) => lireEtat(d).passation?.note ?? null;

function conversation(jetons) {
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  writeFileSync(f, JSON.stringify({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: jetons - 10, output_tokens: 10 } } }) + '\n');
  return f;
}
function valider(d, id) {
  assert.equal(appforge(d, ['taches', 'demarrer', id]).code, 0);
  ecrireRapport(d, id);
  const r = appforge(d, ['taches', 'valider', id]);
  assert.equal(r.code, 0, r.err + r.out);
}

// ---------- Pilote automatique ----------

const FAUX = join(PLUGIN, 'tests', 'faux-claude.mjs');
const envPilote = { ...ENV, APPFORGE_CLAUDE: FAUX, APPFORGE_FACTEUR_ATTENTE: '0.005', APPFORGE_PAS_ATTENTE_S: '0.1', APPFORGE_PAUSE_ERREUR_S: '0', APPFORGE_TELEGRAM_ENV: '/nulle/part' };
const appels = (d) => readFileSync(join(d, 'faux-claude.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

test('pilote : ses sessions sont marquées, même quand il est démarré depuis une session ouverte par le lanceur', () => {
  const d = projet();
  const r = appforge(d, ['pilote', 'boucle'], { env: { ...envPilote, APPFORGE_ATELIER: '1' } });
  assert.equal(r.code, 0, r.err);
  const a = appels(d);
  assert.ok(a.length >= 3);
  assert.ok(a.every((x) => x.pilote === '1'), 'APPFORGE_PILOTE=1 dans chaque session du pilote');
  assert.ok(a.every((x) => x.atelier === null), 'une session du pilote n\'est jamais prise pour une session du lanceur');
});

test('pilote : à l\'étape à essayer, il laisse une note pour que la prochaine conversation la présente seule', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  const r = appforge(d, ['pilote', 'boucle'], { env: envPilote });
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(lireTaches(d).tranches.map((x) => x.statut), ['validee', 'validee', 'validee', 'a_faire']);
  assert.match(lireEtat(d).pilote.arret, /étape 1 prête à essayer/);
  const n = note(d);
  assert.equal(n.statut, 'en_attente');
  assert.equal(n.motif, 'jalon');
  assert.match(n.fait, /pilote/i);
  assert.match(n.prochaine, /étape 1/);
  assert.ok(n.question, 'la suite est une question : le verdict de la personne');
  // La personne ouvre Claude normalement, bien plus tard : la session se réveille quand même (elle n'a qu'une question à poser).
  const etat = lireEtat(d);
  etat.passation.note.ecrite_le = new Date(Date.now() - 5 * 3600_000).toISOString();
  writeFileSync(join(d, 'projet', 'etat.json'), JSON.stringify(etat, null, 2));
  const reveil = hook('reveil.mjs', d, { source: 'startup', session_id: 'session-b' });
  assert.equal(reveil.code, 2);
  const rep = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.match(rep.out, /Construire : la boucle des tranches/);
});

test('pilote : sans accord de la personne, aucune note', () => {
  const d = projet();
  appforge(d, ['pilote', 'boucle'], { env: envPilote });
  assert.match(lireEtat(d).pilote.arret, /étape 1 prête à essayer/);
  assert.equal(note(d), null);
});

test('pilote : quand il démarre, une note en attente est abandonnée (pas de construction en double)', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  valider(d, 'T-01');
  assert.match(pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' }).out, /^DÉCISION : PASSATION/m);
  writeFileSync(join(d, 'faux-claude.json'), JSON.stringify({ toujours_rien: true }));
  appforge(d, ['pilote', 'boucle', '--sessions', '1'], { env: envPilote });
  const t = readFileSync(join(d, 'projet', 'journal', 'passations.jsonl'), 'utf8');
  assert.match(t, /"evenement":"annulee"/);
  assert.match(t, /pilote/);
});

test('réveil : jamais pendant que le pilote tourne', () => {
  const etat = { pilote: { actif: true }, passation: { accord: true, note: { statut: 'en_attente', mode: 'clear', motif: 'jalon', ecrite_le: new Date().toISOString(), reveils: 0 } } };
  const r = doitReveiller({ etat, entree: { source: 'clear', session_id: 's' }, env: { CLAUDE_CODE_ENTRYPOINT: 'cli' } });
  assert.equal(r.reveiller, false);
  assert.match(r.raison, /pilote/);
  etat.pilote.actif = false;
  assert.equal(doitReveiller({ etat, entree: { source: 'clear', session_id: 's' }, env: { CLAUDE_CODE_ENTRYPOINT: 'cli' } }).reveiller, true);
});

// ---------- Compteurs de la boucle ----------

test('boucle : après une passation en pleine construction, la session neuve la reprend sans remettre ses compteurs à zéro', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a', '--max', '6']);
  // Deux relances par le hook de fin de tour : le compteur avance.
  hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] });
  valider(d, 'T-01');
  hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] });
  assert.equal(lireEtat(d).boucle.iterations, 2);
  const r = pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  let b = lireEtat(d).boucle;
  assert.equal(b.active, true);
  assert.equal(b.passation, true);
  assert.equal(b.session_id, null, 'la boucle n\'appartient plus à l\'ancienne session');
  // Session neuve : la reprise le dit, et « boucle demarrer » reprend au lieu de recommencer.
  const rep = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.match(rep.out, /boucle de construction est restée active/);
  const dem = appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-b', '--max', '10']);
  assert.match(dem.out, /reprise après une passation/);
  b = lireEtat(d).boucle;
  assert.equal(b.active, true);
  assert.equal(b.session_id, 'session-b');
  assert.equal(b.iterations, 2, 'compteur gardé');
  assert.equal(b.max_iterations, 6, 'plafond gardé');
  assert.equal(b.passation ?? false, false);
  // Sans passation, « boucle demarrer » repart de zéro, comme avant.
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-c']);
  assert.equal(lireEtat(d).boucle.iterations, 0);
});

// ---------- Limite d'usage ----------

const limite = (d, extra = {}) => lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'stop-failure.mjs')], { input: JSON.stringify({ cwd: d, hook_event_name: 'StopFailure', error: 'rate_limit', session_id: 'session-a', last_assistant_message: "You've hit your session limit · resets 3:45pm", ...extra }), env: { ...ENV, CLAUDE_PROJECT_DIR: d } });

test('limite d\'usage en pleine construction : une note est écrite, pour reprendre sans commande au retour', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  appforge(d, ['taches', 'demarrer', 'T-01']); // la limite tombe au milieu d'une tranche
  assert.equal(limite(d).code, 0);
  const e = lireEtat(d);
  assert.equal(e.derniere_erreur.type, 'rate_limit');
  assert.equal(e.boucle.active, false);
  const n = e.passation.note;
  assert.equal(n.statut, 'en_attente');
  assert.equal(n.motif, 'construction');
  assert.match(n.fait, /limite d'usage/);
  assert.match(n.prochaine, /T-01/);
  // Au retour, par le lanceur : la session se réveille, et reprend la construction (la tranche en cours comprise).
  assert.equal(doitReveiller({ etat: e, entree: { source: 'startup', session_id: 'session-b' }, env: { CLAUDE_CODE_ENTRYPOINT: 'cli', APPFORGE_ATELIER: '1' } }).reveiller, true);
  assert.match(pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' }).out, /Construire : la boucle des tranches/);
});

test('limite d\'usage : pas de note sans accord, sans construction en cours, ou pour une autre erreur', () => {
  const sansAccord = projet();
  appforge(sansAccord, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  limite(sansAccord);
  assert.equal(note(sansAccord), null);
  const sansBoucle = projet();
  pass(sansBoucle, ['accord', 'oui']);
  limite(sansBoucle);
  assert.equal(note(sansBoucle), null);
  const autre = projet();
  pass(autre, ['accord', 'oui']);
  appforge(autre, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  limite(autre, { error: 'authentication_failed' });
  assert.equal(note(autre), null);
});

test('limite d\'usage au moment d\'une passation : la note déjà écrite est gardée telle quelle, et rien n\'est relancé', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  valider(d, 'T-01');
  pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  const avant = note(d);
  limite(d);
  assert.deepEqual(note(d), avant);
  assert.equal(existsSync(join(d, 'projet', 'journal', 'relance.json')), false);
});

// ---------- Plan verrouillé, garde-fichiers, évaluateur ----------

test('plan modifié à la main : pas de passation ; et une reprise le signale avant toute construction', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  valider(d, 'T-01');
  pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  // Le plan est modifié en dehors de l'outil pendant que la note attend.
  const f = join(d, 'projet', 'taches.json');
  const t = JSON.parse(readFileSync(f, 'utf8'));
  t.tranches[1].titre = 'Titre changé à la main';
  writeFileSync(f, JSON.stringify(t, null, 2));
  const rep = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.equal(rep.code, 0);
  assert.match(rep.out, /plan verrouillé a été modifié/);
  // Et un nouveau point est refusé tant que le plan n'est pas remis en ordre.
  const r = pass(d, ['point', '--motif', 'construction', '--fait', 'x'], { APPFORGE_TRANSCRIPT: conversation(400_000), APPFORGE_ATELIER: '1', CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.notEqual(r.code, 0);
  assert.match(r.err + r.out, /plan verrouillé a été modifié/);
});

test('garde-fichiers : les commandes de passation passent ; le plan et les rapports restent protégés ; l\'évaluateur n\'écrit pas l\'état', () => {
  assert.equal(refusCommande('appforge passation point --motif construction --fait "T-03 validée (3/16)."', ''), null);
  assert.equal(refusCommande('appforge passation reprendre', ''), null);
  assert.ok(refusFichier('projet/taches.json', ''));
  assert.ok(refusFichier('projet/evaluations/T-01.md', ''));
  assert.ok(refusFichier('projet/etat.json', 'plugin-appforge:evaluateur'), 'l\'évaluateur ne peut pas écrire une note de passation');
  assert.ok(refusFichier('AGENTS.md', 'plugin-appforge:evaluateur'));
});

// ---------- Retour en arrière ----------

test('annuler (retour à une étape validée) : une note en attente est abandonnée', () => {
  const d = projet({ git: true });
  pass(d, ['accord', 'oui']);
  const enregistrer = (m) => {
    lancer(d, 'git', ['add', '-A']);
    lancer(d, 'git', ['commit', '-qm', m]);
  };
  enregistrer('accord');
  for (const id of ['T-01', 'T-02', 'T-03']) {
    valider(d, id);
    enregistrer(id);
  }
  // Une note attend au moment où l'étape est validée (la personne a donné son verdict sans passer par /clear) :
  // elle se retrouve donc dans l'état enregistré sous l'étiquette de l'étape.
  const etat = lireEtat(d);
  etat.passation.note = { statut: 'en_attente', mode: 'clear', motif: 'jalon', etape: 'jalon', fait: 'x', prochaine: 'y', question: null, ecrite_le: new Date().toISOString(), session_avant: 'session-a', reveils: 0 };
  writeFileSync(join(d, 'projet', 'etat.json'), JSON.stringify(etat, null, 2));
  assert.equal(appforge(d, ['taches', 'jalon-valider', '1']).code, 0);
  assert.equal(JSON.parse(lancer(d, 'git', ['show', 'appforge-jalon-1:projet/etat.json']).out).passation.note.statut, 'en_attente');
  appforge(d, ['etat', 'etape', 'construction']);
  valider(d, 'T-04');
  enregistrer('T-04');
  const r = appforge(d, ['annuler', 'appliquer']);
  assert.equal(r.code, 0, r.err + r.out);
  const n = note(d);
  assert.ok(!n || n.statut !== 'en_attente', 'aucune note en attente après un retour en arrière');
  assert.notEqual(pass(d, ['reprendre']).code, 0);
});
