// La passation côté hooks : noter la session qui démarre, réveiller la session neuve quand une note
// l'attend, et dire au lanceur que l'ancienne session est au repos (tranche P2 du chantier « passation »).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, ecrireRapport, lancer, lireEtat, PLUGIN, projet } from './outils.mjs';
import { doitRelancer, doitReveiller, MAX_REVEILS } from '../scripts/lib/passation.mjs';

const ENV = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '', CLAUDE_CODE_ENTRYPOINT: 'cli', APPFORGE_REVEIL_DELAI_MS: '0' };
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { ...ENV, ...env } });
const hook = (nom, d, entree, env = {}) => lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', nom)], { input: JSON.stringify({ cwd: d, ...entree }), env: { ...ENV, CLAUDE_PROJECT_DIR: d, ...env }, timeout: 20_000 });

function conversation(jetons) {
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  writeFileSync(f, JSON.stringify({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: 3, cache_read_input_tokens: jetons - 103, cache_creation_input_tokens: 60, output_tokens: 40 } } }) + '\n');
  return f;
}
const trace = (d) => {
  const f = join(d, 'projet', 'journal', 'passations.jsonl');
  return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
};
const marque = (d) => join(d, 'projet', 'journal', 'relance.json');

/** Projet après l'interview, avec une note de passation en attente écrite par « session-a ». */
function avecNote({ atelier = false, question = null } = {}) {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  pass(d, ['accord', 'oui']);
  const args = ['point', '--motif', 'etape', '--fait', 'Interview validée.'];
  if (question) args.push('--question', question);
  const r = pass(d, args, { APPFORGE_TRANSCRIPT: conversation(90_000), APPFORGE_ATELIER: atelier ? '1' : '' });
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  return d;
}

/** Projet en construction, T-01 validée, note de passation « entre deux tranches » écrite avec le lanceur. */
function noteEnConstruction() {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a', '--max', '6']);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  assert.equal(appforge(d, ['taches', 'valider', 'T-01']).code, 0);
  const r = pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  return d;
}

// ---------- Déclarations ----------

test('hooks.json : le réveil est un hook de démarrage « à réveil », limité au démarrage et à /clear', () => {
  const h = JSON.parse(readFileSync(join(PLUGIN, 'hooks', 'hooks.json'), 'utf8')).hooks;
  const groupes = h.SessionStart.filter((g) => g.hooks.some((x) => x.args.join(' ').includes('reveil.mjs')));
  assert.equal(groupes.length, 1);
  assert.equal(groupes[0].matcher, 'startup|clear');
  const reveil = groupes[0].hooks.find((x) => x.args.join(' ').includes('reveil.mjs'));
  assert.equal(reveil.asyncRewake, true);
  assert.ok(h.SessionEnd, 'la fin de session est tracée');
});

// ---------- Démarrage de session ----------

test('SessionStart : note la session en cours dans projet/journal/session.json, et garde son résumé', () => {
  const d = projet();
  const r = hook('session-start.mjs', d, { hook_event_name: 'SessionStart', source: 'startup', session_id: 'session-x', transcript_path: '/chemin/session-x.jsonl' }, { APPFORGE_ATELIER: '1' });
  assert.equal(r.code, 0);
  assert.match(r.out, /État du projet appforge \(nouvelle session\)/);
  const s = JSON.parse(readFileSync(join(d, 'projet', 'journal', 'session.json'), 'utf8'));
  assert.equal(s.session_id, 'session-x');
  assert.equal(s.transcript_path, '/chemin/session-x.jsonl');
  assert.equal(s.source, 'startup');
  assert.equal(s.atelier, true);
  assert.equal(s.pilote, false);
  const t = trace(d).at(-1);
  assert.equal(t.evenement, 'debut_session');
  assert.equal(t.session, 'session-x');
  assert.equal(t.source, 'startup');
});

test('SessionStart : hors projet, rien n\'est écrit ni affiché', () => {
  const d = dossierTemp();
  const r = hook('session-start.mjs', d, { source: 'startup', session_id: 's', transcript_path: '/x' });
  assert.equal(r.out + r.err, '');
  assert.equal(existsSync(join(d, 'projet')), false);
});

test('la taille de la conversation se lit dans l\'enregistrement noté au démarrage de la session', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  pass(d, ['accord', 'oui']);
  hook('session-start.mjs', d, { source: 'startup', session_id: 'session-a', transcript_path: conversation(90_000) });
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.']); // sans APPFORGE_TRANSCRIPT
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  assert.equal(lireEtat(d).passation.note.jetons, 90_000);
  // Ouverte par le lanceur : la session l'a noté, la commande le sait même si la variable n'arrive pas jusqu'à elle.
  const e = projet({ plan: null });
  appforge(e, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(e, ['etat', 'etape', 'maquette']);
  pass(e, ['accord', 'oui']);
  hook('session-start.mjs', e, { source: 'startup', session_id: 'session-a', transcript_path: conversation(90_000) }, { APPFORGE_ATELIER: '1' });
  pass(e, ['point', '--motif', 'etape', '--fait', 'Interview validée.']);
  assert.equal(lireEtat(e).passation.note.mode, 'lanceur');
});

test('SessionEnd : la fin de session est tracée', () => {
  const d = projet();
  const r = hook('session-end.mjs', d, { hook_event_name: 'SessionEnd', session_id: 'session-x', reason: 'clear' });
  assert.equal(r.code, 0);
  assert.equal(r.out + r.err, '');
  const t = trace(d).at(-1);
  assert.equal(t.evenement, 'fin_session');
  assert.equal(t.session, 'session-x');
  assert.equal(t.raison, 'clear');
  assert.equal(hook('session-end.mjs', dossierTemp(), { session_id: 's', reason: 'other' }).out, '');
});

// ---------- Faut-il réveiller la session neuve ? (fonction pure) ----------

const MAINTENANT = Date.parse('2026-12-06T12:00:00Z');
const ilYA = (minutes) => new Date(MAINTENANT - minutes * 60_000).toISOString();
const cas = (note = {}, entree = {}, env = {}) => ({
  etat: { passation: { accord: true, note: { statut: 'en_attente', mode: 'clear', motif: 'etape', ecrite_le: ilYA(2), reveils: 0, question: null, ...note } } },
  entree: { source: 'startup', session_id: 'session-b', ...entree },
  env: { CLAUDE_CODE_ENTRYPOINT: 'cli', ...env },
  maintenant: MAINTENANT,
});

test('réveil : rien sans note en attente', () => {
  assert.equal(doitReveiller({ ...cas(), etat: {} }).reveiller, false);
  assert.equal(doitReveiller({ ...cas(), etat: { passation: { accord: true } } }).reveiller, false);
  assert.equal(doitReveiller(cas({ statut: 'reprise' })).reveiller, false);
  assert.equal(doitReveiller(cas({ statut: 'annulee' })).reveiller, false);
});

test('réveil : après /clear et par le lanceur, toujours', () => {
  assert.equal(doitReveiller(cas({ ecrite_le: ilYA(600) }, { source: 'clear' })).reveiller, true);
  assert.equal(doitReveiller(cas({ ecrite_le: ilYA(600) }, { source: 'startup' }, { APPFORGE_ATELIER: '1' })).reveiller, true);
});

test('réveil : Claude ouvert normalement → seulement si la note est récente, ou si la suite est une question', () => {
  assert.equal(doitReveiller(cas({ ecrite_le: ilYA(5) })).reveiller, true);
  const vieille = doitReveiller(cas({ ecrite_le: ilYA(20) }));
  assert.equal(vieille.reveiller, false);
  assert.match(vieille.raison, /trop vieille|plus de 15/);
  assert.equal(doitReveiller(cas({ ecrite_le: ilYA(20), question: 'Quel nom ?' })).reveiller, true);
  assert.equal(doitReveiller(cas({ ecrite_le: ilYA(20), motif: 'jalon' })).reveiller, true);
});

test('réveil : jamais dans une session du pilote, une session sans écran, un sous-agent, une conversation reprise ou résumée', () => {
  assert.equal(doitReveiller(cas({}, { source: 'clear' }, { APPFORGE_PILOTE: '1' })).reveiller, false);
  assert.equal(doitReveiller(cas({}, { source: 'clear' }, { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' })).reveiller, false);
  assert.equal(doitReveiller(cas({}, { source: 'clear', agent_id: 'a1' })).reveiller, false);
  assert.equal(doitReveiller(cas({}, { source: 'resume' })).reveiller, false);
  assert.equal(doitReveiller(cas({}, { source: 'compact' })).reveiller, false);
});

test('réveil : pas plus de trois fois pour une même note, et jamais sans accord', () => {
  assert.equal(doitReveiller(cas({ reveils: MAX_REVEILS - 1 }, { source: 'clear' })).reveiller, true);
  const trop = doitReveiller(cas({ reveils: MAX_REVEILS }, { source: 'clear' }));
  assert.equal(trop.reveiller, false);
  assert.match(trop.raison, /3/);
  const c = cas({}, { source: 'clear' });
  c.etat.passation.accord = false;
  assert.equal(doitReveiller(c).reveiller, false);
});

// ---------- Le hook de réveil ----------

test('hook de réveil : note en attente → code 2 et un texte de faits, jamais un ordre déguisé', () => {
  const d = avecNote();
  const r = hook('reveil.mjs', d, { hook_event_name: 'SessionStart', source: 'clear', session_id: 'session-b' });
  assert.equal(r.code, 2);
  assert.equal(r.out, '');
  assert.match(r.err, /passation est en attente/);
  assert.match(r.err, /pas de la personne/);
  assert.match(r.err, /AGENTS\.md/);
  assert.match(r.err, /appforge passation reprendre/);
  assert.equal(lireEtat(d).passation.note.reveils, 1);
  const t = trace(d).at(-1);
  assert.equal(t.evenement, 'reveil');
  assert.equal(t.session, 'session-b');
  assert.equal(t.source, 'clear');
});

test('hook de réveil : trois réveils au plus, puis silence', () => {
  const d = avecNote();
  for (let i = 0; i < MAX_REVEILS; i++) assert.equal(hook('reveil.mjs', d, { source: 'clear', session_id: 's' + i }).code, 2);
  const r = hook('reveil.mjs', d, { source: 'clear', session_id: 's9' });
  assert.equal(r.code, 0);
  assert.equal(r.out + r.err, '');
  assert.equal(lireEtat(d).passation.note.reveils, MAX_REVEILS);
});

test('hook de réveil : silence hors projet, sans note, dans le pilote, et après la reprise', () => {
  assert.equal(hook('reveil.mjs', dossierTemp(), { source: 'clear', session_id: 's' }).code, 0);
  const sans = projet();
  const r0 = hook('reveil.mjs', sans, { source: 'clear', session_id: 's' });
  assert.equal(r0.code, 0);
  assert.equal(r0.out + r0.err, '');
  const d = avecNote();
  const r1 = hook('reveil.mjs', d, { source: 'clear', session_id: 's' }, { APPFORGE_PILOTE: '1' });
  assert.equal(r1.code, 0);
  assert.equal(r1.err, '');
  assert.equal(pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' }).code, 0);
  assert.equal(hook('reveil.mjs', d, { source: 'clear', session_id: 'session-c' }).code, 0);
});

// ---------- Fin de tour : la marque de relance pour le lanceur ----------

test('relance (fonction pure) : note du lanceur, session au repos, même session → oui', () => {
  const etat = { passation: { accord: true, note: { statut: 'en_attente', mode: 'lanceur', session_avant: 'session-a' } } };
  const taches = { tranches: [{ id: 'T-01', statut: 'validee' }] };
  const oui = { etat, taches, entree: { session_id: 'session-a', background_tasks: [] }, env: { APPFORGE_ATELIER: '1' } };
  assert.equal(doitRelancer(oui), true);
  assert.equal(doitRelancer({ ...oui, env: {} }), false, 'sans lanceur');
  assert.equal(doitRelancer({ ...oui, entree: { session_id: 'autre' } }), false, 'autre session');
  assert.equal(doitRelancer({ ...oui, entree: { session_id: 'session-a', background_tasks: [{ status: 'running' }] } }), false, 'agent au travail');
  assert.equal(doitRelancer({ ...oui, taches: { tranches: [{ id: 'T-01', statut: 'en_cours' }] } }), false, 'tranche en cours');
  assert.equal(doitRelancer({ ...oui, etat: { passation: { note: { ...etat.passation.note, mode: 'clear' } } } }), false, 'note à reprendre par /clear');
  assert.equal(doitRelancer({ ...oui, etat: { passation: { note: { ...etat.passation.note, statut: 'reprise' } } } }), false, 'note déjà reprise');
  assert.equal(doitRelancer({ ...oui, env: { APPFORGE_ATELIER: '1', APPFORGE_PILOTE: '1' } }), false, 'pilote');
});

test('Stop : note du lanceur et session au repos → marque de relance posée, session laissée libre de s\'arrêter', () => {
  const d = avecNote({ atelier: true });
  const r = hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'session-a', background_tasks: [] }, { APPFORGE_ATELIER: '1' });
  assert.equal(r.code, 0);
  assert.equal(r.out, '');
  const m = JSON.parse(readFileSync(marque(d), 'utf8'));
  assert.equal(m.session_id, 'session-a');
  assert.ok(m.quand);
  assert.equal(trace(d).at(-1).evenement, 'relance');
});

test('Stop : pas de marque sans lanceur, pour une autre session, ou avec un agent encore au travail', () => {
  const d = avecNote({ atelier: true });
  hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] });
  assert.equal(existsSync(marque(d)), false, 'sans lanceur');
  hook('stop.mjs', d, { session_id: 'autre', background_tasks: [] }, { APPFORGE_ATELIER: '1' });
  assert.equal(existsSync(marque(d)), false, 'autre session');
  hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [{ id: 'x', status: 'running' }] }, { APPFORGE_ATELIER: '1' });
  assert.equal(existsSync(marque(d)), false, 'agent au travail');
  const c = avecNote(); // note à reprendre par /clear : le lanceur n'a rien à faire
  hook('stop.mjs', c, { session_id: 'session-a', background_tasks: [] }, { APPFORGE_ATELIER: '1' });
  assert.equal(existsSync(marque(c)), false, 'note en mode /clear');
});

test('Stop : en pleine construction, la passation passe avant la relance de la boucle, et la boucle reste active', () => {
  const d = noteEnConstruction();
  const avant = lireEtat(d).boucle;
  assert.equal(avant.active, true);
  const r = hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] }, { APPFORGE_ATELIER: '1' });
  assert.equal(r.out, '', 'la session n\'est pas relancée : elle doit s\'arrêter pour laisser la place');
  assert.ok(existsSync(marque(d)));
  const apres = lireEtat(d).boucle;
  assert.equal(apres.active, true);
  assert.equal(apres.iterations, avant.iterations);
});

test('Stop : une note en attente écrite par cette session (mode /clear) ne relance pas non plus la boucle', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  // Note posée à la main dans l'état, comme si un point « verdict » l'avait écrite avec la boucle restée active.
  const etat = lireEtat(d);
  etat.passation.note = { statut: 'en_attente', mode: 'clear', motif: 'verdict', etape: 'construction', fait: 'x', prochaine: 'y', question: null, ecrite_le: new Date().toISOString(), session_avant: 'session-a', reveils: 0 };
  writeFileSync(join(d, 'projet', 'etat.json'), JSON.stringify(etat, null, 2));
  const r = hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] });
  assert.equal(r.out, '');
  assert.equal(existsSync(marque(d)), false);
});

test('Stop : sans note de passation, la boucle de construction relance comme avant', () => {
  const d = projet();
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'session-a']);
  const r = hook('stop.mjs', d, { session_id: 'session-a', background_tasks: [] });
  assert.match(r.out, /"decision":"block"/);
});
