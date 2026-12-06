// Le lanceur « atelier » : ouvre Claude, le ferme au repos quand une passation est prête, en rouvre un.
// Tests avec un faux « claude » (tests/faux-claude-atelier.mjs). Tranche P3 du chantier « passation ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { accessSync, constants, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, lancer, lireEtat, PLUGIN, projet } from './outils.mjs';
import { argumentsDeRelance, environnementAtelier } from '../scripts/atelier.mjs';
import { decider, MAX_PAR_HEURE } from '../scripts/lib/passation.mjs';

const ATELIER = join(PLUGIN, 'scripts', 'atelier.mjs');
const FAUX = join(PLUGIN, 'tests', 'faux-claude-atelier.mjs');
// Environnement d'un terminal ordinaire : rien d'une session Claude Code en cours.
const ENV = { APPFORGE_CLAUDE: FAUX, APPFORGE_ATELIER_INTERVALLE_MS: '40', APPFORGE_ATELIER_PAUSE_MS: '0', CLAUDECODE: '', CLAUDE_CODE_SESSION_ID: '', CLAUDE_CODE_ENTRYPOINT: '', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '' };
const atelier = (d, args = [], env = {}) => lancer(d, process.execPath, [ATELIER, d, ...args], { env: { ...ENV, ...env }, timeout: 30_000 });
const scenario = (d, sc) => writeFileSync(join(d, 'faux-atelier.json'), JSON.stringify(sc));
const appels = (d) => (existsSync(join(d, 'faux-atelier.log')) ? readFileSync(join(d, 'faux-atelier.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const lancements = (d) => appels(d).filter((a) => !a.signal);
const trace = (d) => {
  const f = join(d, 'projet', 'journal', 'passations.jsonl');
  return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
};
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '', ...env } });

// ---------- Le lanceur ----------

test('lanceur : une passation → la session est fermée au repos, une neuve est ouverte ; la personne quitte → fin', () => {
  const d = projet();
  scenario(d, { plan: ['passation', 'quitter'] });
  const r = atelier(d);
  assert.equal(r.code, 0, r.err);
  const a = appels(d);
  assert.equal(lancements(d).length, 2, 'deux sessions : l\'ancienne, puis la neuve');
  assert.ok(a.some((x) => x.appel === 1 && x.signal === 'SIGTERM'), 'l\'ancienne session a reçu un signal d\'arrêt propre');
  assert.equal(existsSync(join(d, 'projet', 'journal', 'relance.json')), false, 'la marque de relance est effacée');
  const t = trace(d).map((x) => x.evenement);
  assert.ok(t.includes('lanceur_ferme'));
  assert.ok(t.indexOf('lanceur_ouvre') > t.indexOf('lanceur_ferme'));
});

test('lanceur : pas de relance quand la personne quitte d\'elle-même', () => {
  const d = projet();
  scenario(d, { plan: ['quitter'] });
  assert.equal(atelier(d).code, 0);
  assert.equal(lancements(d).length, 1);
});

test('lanceur : plusieurs passations de suite', () => {
  const d = projet();
  scenario(d, { plan: ['passation', 'passation', 'passation', 'quitter'] });
  assert.equal(atelier(d).code, 0);
  assert.equal(lancements(d).length, 4);
});

test('lanceur : plafond contre l\'emballement — au-delà, la session n\'est plus fermée', () => {
  const d = projet();
  scenario(d, { plan: ['passation'], duree_ms: 1200 }); // chaque session demande une relance, sans fin
  const r = atelier(d, [], { APPFORGE_ATELIER_MAX: '2' });
  assert.equal(r.code, 0, r.err);
  assert.equal(lancements(d).length, 3, 'la première session, puis deux relances, pas plus');
  assert.ok(trace(d).some((x) => x.evenement === 'lanceur_plafond'));
  assert.equal(appels(d).filter((x) => x.signal).length, 2, 'la troisième session n\'a pas été fermée par le lanceur');
});

test('lanceur : jamais de clé payante, et la session sait qu\'elle est ouverte par le lanceur', () => {
  const d = projet();
  scenario(d, { plan: ['passation', 'quitter'] });
  atelier(d, [], { ANTHROPIC_API_KEY: 'fausse-cle-de-test', ANTHROPIC_AUTH_TOKEN: 'jeton-test', APPFORGE_PILOTE: '1' });
  for (const a of lancements(d)) {
    assert.equal(a.cle, null);
    assert.equal(a.jeton, null);
    assert.equal(a.atelier, '1');
    assert.equal(a.pilote, null);
  }
  const env = environnementAtelier({ ANTHROPIC_API_KEY: 'x', ANTHROPIC_AUTH_TOKEN: 'y', PATH: '/bin' });
  assert.deepEqual([env.ANTHROPIC_API_KEY, env.ANTHROPIC_AUTH_TOKEN, env.APPFORGE_ATELIER, env.PATH], [undefined, undefined, '1', '/bin']);
});

test('lanceur : les options sont transmises ; à la relance, ni reprise d\'ancienne conversation ni message de départ', () => {
  const d = projet();
  scenario(d, { plan: ['passation', 'quitter'] });
  atelier(d, ['--model', 'haiku', '--continue', '--plugin-dir', '/quelque/part']);
  const [premier, second] = lancements(d);
  assert.deepEqual(premier.args, ['--model', 'haiku', '--continue', '--plugin-dir', '/quelque/part']);
  assert.deepEqual(second.args, ['--model', 'haiku', '--plugin-dir', '/quelque/part']);
  assert.deepEqual(argumentsDeRelance(['bonjour', '--model', 'haiku']), ['--model', 'haiku']);
  assert.deepEqual(argumentsDeRelance(['--resume', 'abc-123', '--model', 'haiku']), ['--model', 'haiku']);
  assert.deepEqual(argumentsDeRelance(['-r', '--model', 'haiku', '-c']), ['--model', 'haiku']);
  assert.deepEqual(argumentsDeRelance(['--settings', 'x.json', '--fork-session']), ['--settings', 'x.json']);
});

test('lanceur : une session neuve qui plante tout de suite arrête le lanceur (pas de boucle)', () => {
  const d = projet();
  scenario(d, { plan: ['passation', 'planter'] });
  const r = atelier(d);
  assert.notEqual(r.code, 0);
  assert.equal(lancements(d).length, 2);
  assert.match(r.err, /arrêté/);
});

test('lanceur : marche aussi dans un dossier qui n\'est pas encore un projet', () => {
  const d = dossierTemp();
  scenario(d, { plan: ['quitter'] });
  assert.equal(atelier(d).code, 0);
  assert.equal(lancements(d).length, 1);
  assert.equal(existsSync(join(d, 'projet')), false, 'le lanceur ne crée rien');
});

test('lanceur : refuse de s\'ouvrir depuis l\'intérieur d\'une session Claude', () => {
  const d = projet();
  scenario(d, { plan: ['quitter'] });
  const r = atelier(d, [], { CLAUDECODE: '1' });
  assert.notEqual(r.code, 0);
  assert.match(r.err, /terminal/);
  assert.equal(lancements(d).length, 0);
});

// ---------- Le fichier « atelier » du projet ----------

test('accord oui : crée le fichier ./atelier, exécutable, qui pointe vers le lanceur du plugin', () => {
  const d = projet({ git: true });
  assert.equal(existsSync(join(d, 'atelier')), false);
  const r = pass(d, ['accord', 'oui']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /\.\/atelier/);
  const f = join(d, 'atelier');
  accessSync(f, constants.X_OK);
  const contenu = readFileSync(f, 'utf8');
  assert.match(contenu, /^#!\/bin\/sh/);
  assert.ok(contenu.includes(ATELIER));
  // Propre à cet ordinateur : il ne va pas dans l'historique.
  assert.equal(lancer(d, 'git', ['check-ignore', '-q', 'atelier']).code, 0);
  assert.equal(existsSync(join(d, '.gitignore')), false, 'le .gitignore du projet n\'est pas créé ici (il vient plus tard, du modèle complet)');
});

test('accord non : pas de fichier ./atelier', () => {
  const d = projet();
  pass(d, ['accord', 'non']);
  assert.equal(existsSync(join(d, 'atelier')), false);
});

test('./atelier : se lance depuis n\'importe où et ouvre Claude dans le dossier du projet', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  scenario(d, { plan: ['passation', 'quitter'] });
  const r = lancer(dossierTemp(), join(d, 'atelier'), ['--model', 'haiku'], { env: ENV, timeout: 30_000 });
  assert.equal(r.code, 0, r.err);
  assert.equal(lancements(d).length, 2);
  assert.deepEqual(lancements(d)[0].args, ['--model', 'haiku']);
});

test('démarrage de session : le fichier ./atelier est remis à jour si l\'accord est donné, jamais créé sans accord', () => {
  const hook = (d) => lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'session-start.mjs')], { input: JSON.stringify({ cwd: d, source: 'startup', session_id: 's1', transcript_path: '/x' }), env: { CLAUDE_PROJECT_DIR: d, APPFORGE_ATELIER: '', APPFORGE_PILOTE: '' } });
  const sans = projet();
  hook(sans);
  assert.equal(existsSync(join(sans, 'atelier')), false);
  const d = projet();
  pass(d, ['accord', 'oui']);
  writeFileSync(join(d, 'atelier'), '#!/bin/sh\nexec node /ancien/chemin/atelier.mjs\n');
  hook(d);
  assert.ok(readFileSync(join(d, 'atelier'), 'utf8').includes(ATELIER), 'chemin du plugin remis à jour');
  rmSync(join(d, 'atelier'));
  hook(d);
  assert.ok(existsSync(join(d, 'atelier')), 'recréé s\'il a disparu');
  assert.equal(lireEtat(d).passation.accord, true);
});

// ---------- Plafond côté décision ----------

test('décision : pas plus de six passations par heure', () => {
  assert.equal(MAX_PAR_HEURE, 6);
  const base = { etat: { etape: 'maquette', passation: { accord: true } }, taches: { tranches: [], jalons: [] }, motif: 'etape', jetons: 500_000, atelier: true };
  assert.equal(decider({ ...base, recentes: 5 }).action, 'passation');
  const r = decider({ ...base, recentes: 6 });
  assert.equal(r.action, 'enchainer');
  assert.match(r.raison, /6/);
});

test('point : six notes écrites dans l\'heure → la septième n\'est pas écrite', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  pass(d, ['accord', 'oui']);
  const conv = join(dossierTemp(), 'c.jsonl');
  writeFileSync(conv, JSON.stringify({ type: 'assistant', isSidechain: false, message: { usage: { input_tokens: 90_000, output_tokens: 10 } } }) + '\n');
  const f = join(d, 'projet', 'journal', 'passations.jsonl');
  const lignes = Array.from({ length: 6 }, (_, i) => JSON.stringify({ quand: new Date(Date.now() - (i + 1) * 60_000).toISOString(), evenement: 'note', session: 's' + i }));
  writeFileSync(f, readFileSync(f, 'utf8') + lignes.join('\n') + '\n');
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conv });
  assert.match(r.out, /^DÉCISION : ENCHAINER/m);
  assert.equal(lireEtat(d).passation.note ?? null, null);
});
