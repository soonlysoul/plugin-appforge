import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, ecrireRapport, lancer, lireEtat, lireTaches, planSimple, PLUGIN, projet, tranche } from './outils.mjs';
import { refusCommande, refusFichier } from '../scripts/hooks/garde-fichiers.mjs';
import { decider } from '../scripts/hooks/stop.mjs';
import { interpreter, verifierFiches } from '../scripts/architecture.mjs';

const hook = (nom, cwd, entree) => lancer(cwd, process.execPath, [join(PLUGIN, 'scripts', 'hooks', nom)], { input: JSON.stringify({ cwd, ...entree }), env: { CLAUDE_PROJECT_DIR: cwd } });

// ---------- garde-fichiers ----------
test('garde : taches.json et .env refusés pour tous, evaluations réservé à l\'évaluateur', () => {
  assert.match(refusFichier('projet/taches.json', ''), /appforge taches/);
  assert.match(refusFichier('projet/taches.json', 'plugin-appforge:evaluateur'), /appforge taches/);
  assert.match(refusFichier('.env', 'plugin-appforge:developpeur'), /secrets/);
  assert.match(refusFichier('.env.local', ''), /secrets/);
  assert.equal(refusFichier('.env.example', ''), null);
  assert.match(refusFichier('projet/evaluations/T-01.md', 'plugin-appforge:developpeur'), /évaluateur/);
  assert.match(refusFichier('projet/evaluations/T-01.md', ''), /évaluateur/);
  assert.equal(refusFichier('projet/evaluations/T-01.md', 'plugin-appforge:evaluateur'), null);
  assert.equal(refusFichier('projet/evaluations/T-01.md', 'evaluateur'), null);
  assert.match(refusFichier('src/app/page.tsx', 'plugin-appforge:evaluateur'), /ne modifie pas le code/);
  assert.equal(refusFichier('src/app/page.tsx', 'plugin-appforge:developpeur'), null);
  assert.equal(refusFichier('projet/QUESTIONS.md', ''), null);
});

test('garde : commandes de terminal', () => {
  assert.equal(refusCommande('appforge taches valider T-01', ''), null);
  assert.equal(refusCommande('cat projet/taches.json', ''), null);
  assert.equal(refusCommande('npm run verifier', ''), null);
  assert.equal(refusCommande('grep -rn "process.env.DATABASE_FILE" src', ''), null);
  assert.equal(refusCommande('cat .env.example', ''), null);
  assert.equal(refusCommande('ls -la .env', ''), null);
  assert.equal(refusCommande('git add -A', ''), null);
  assert.match(refusCommande('sed -i s/a_faire/validee/ projet/taches.json', ''), /appforge taches/);
  assert.match(refusCommande('echo "{}" > projet/taches.json', ''), /appforge taches/);
  assert.match(refusCommande('node -e "require(\'fs\').writeFileSync(\'projet/taches.json\',\'\')"', ''), /appforge taches/);
  assert.match(refusCommande('cat .env', ''), /secrets/);
  assert.match(refusCommande('cp .env.example .env', ''), /secrets/);
  assert.match(refusCommande('echo "- Verdict : accepté" > projet/evaluations/T-01.md', 'plugin-appforge:developpeur'), /évaluateur/);
  assert.equal(refusCommande('echo ok > projet/evaluations/T-01.md', 'plugin-appforge:evaluateur'), null);
});

test('garde : le hook répond « deny » dans un projet et se tait ailleurs', () => {
  const d = projet();
  const r = hook('garde-fichiers.mjs', d, { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: join(d, 'projet', 'taches.json') } });
  assert.equal(JSON.parse(r.out).hookSpecificOutput.permissionDecision, 'deny');
  const ok = hook('garde-fichiers.mjs', d, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: 'src/app/page.tsx' } });
  assert.equal(ok.out, '');
  const rel = hook('garde-fichiers.mjs', d, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: 'projet/evaluations/T-01.md' }, agent_type: 'plugin-appforge:evaluateur' });
  assert.equal(rel.out, '');
  const libre = projet({ verrouiller: false });
  assert.equal(hook('garde-fichiers.mjs', libre, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: 'projet/taches.json' } }).out, '', 'plan non verrouillé : écriture libre');
  assert.match(hook('garde-fichiers.mjs', libre, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: '.env' } }).out, /deny/);
  const hors = hook('garde-fichiers.mjs', d, { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: '/tmp/ailleurs/taches.json' } });
  assert.equal(hors.out, '');
});

// ---------- boucle (Stop) ----------
const planVerrouille = () => lireTaches(projet());

test('stop : sans boucle active, ou pour une autre session, on laisse s\'arrêter sans rien changer', () => {
  const t = planVerrouille();
  assert.equal(decider(null, t, 's1').relancer, false);
  const b = { active: true, session_id: 's1', iterations: 0, max_iterations: 10 };
  const d = decider(b, t, 's2');
  assert.equal(d.relancer, false);
  assert.equal(d.boucle, b);
});

test('stop : relance tant qu\'il reste une tranche, puis s\'arrête sans progrès ou au maximum', () => {
  const t = planVerrouille();
  let b = { active: true, session_id: null, iterations: 0, max_iterations: 10 };
  let d = decider(b, t, 's1');
  assert.equal(d.relancer, true);
  assert.equal(d.boucle.session_id, 's1');
  assert.match(d.raison, /T-01/);
  d = decider(d.boucle, t, 's1'); // rien n'a bougé : 1
  assert.equal(d.relancer, true);
  d = decider(d.boucle, t, 's1'); // rien n'a bougé : 2 → arrêt
  assert.equal(d.relancer, false);
  assert.equal(d.boucle.active, false);
  assert.match(d.raison, /aucune tranche/);
  // maximum de relances
  b = { active: true, session_id: 's1', iterations: 3, max_iterations: 3 };
  d = decider(b, t, 's1');
  assert.equal(d.relancer, false);
  assert.match(d.raison, /maximum/);
});

test('stop : s\'arrête au jalon, et si le plan a été modifié à la main', () => {
  const t = planVerrouille();
  for (const x of t.tranches.filter((x) => x.jalon === 1)) x.statut = 'validee';
  const d = decider({ active: true, session_id: 's1' }, t, 's1');
  assert.equal(d.relancer, false);
  assert.match(d.raison, /essayer/);
  const t2 = planVerrouille();
  t2.tranches[0].criteres = ['plus facile'];
  assert.match(decider({ active: true }, t2, 's1').raison, /modifié/);
});

test('stop : le hook bloque l\'arrêt et enregistre la boucle ; « boucle arreter » la coupe', () => {
  const d = projet();
  assert.equal(hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'abc' }).out, '');
  assert.equal(appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'abc', '--max', '4']).code, 0);
  const r = hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'abc' });
  const j = JSON.parse(r.out);
  assert.equal(j.decision, 'block');
  assert.match(j.reason, /relance 1\/4/);
  assert.equal(lireEtat(d).boucle.iterations, 1);
  assert.equal(hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'autre' }).out, '');
  // un agent tourne encore en arrière-plan : simple pause, on ne compte rien
  assert.equal(hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'abc', background_tasks: [{ id: 't1', type: 'agent', status: 'running' }] }).out, '');
  assert.equal(lireEtat(d).boucle.iterations, 1);
  appforge(d, ['etat', 'boucle', 'arreter', '--raison', 'essai']);
  assert.equal(lireEtat(d).boucle.active, false);
  assert.equal(hook('stop.mjs', d, { hook_event_name: 'Stop', session_id: 'abc' }).out, '');
});

test('boucle demarrer : un identifiant de session non remplacé est ignoré', () => {
  const d = projet();
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', '${CLAUDE_SESSION_ID}']);
  assert.equal(lireEtat(d).boucle.session_id, null);
  assert.equal(lireEtat(d).boucle.max_iterations, 10);
});

// ---------- mutants ----------
function projetAvecCode() {
  const plan = planSimple();
  plan.tranches[0].preuve = 'node test.mjs';
  const d = projet({ plan });
  mkdirSync(join(d, 'src'), { recursive: true });
  writeFileSync(join(d, 'src', 'calcul.mjs'), 'export const majeur = (age) => age >= 18;\nexport const double = (n) => n * 2;\n');
  writeFileSync(join(d, 'test.mjs'), "import { majeur } from './src/calcul.mjs';\nif (majeur(17) || !majeur(18)) process.exit(1);\n");
  mkdirSync(join(d, 'projet', 'evaluations'), { recursive: true });
  return d;
}
const ecrireMutants = (d, mutants) => writeFileSync(join(d, 'projet', 'evaluations', 'T-01.mutants.json'), JSON.stringify({ mutants }));

test('mutants : détecté, survivant, invalide ; le code est toujours restauré', () => {
  const d = projetAvecCode();
  const avant = readFileSync(join(d, 'src', 'calcul.mjs'), 'utf8');
  ecrireMutants(d, [
    { id: 'M1', fichier: 'src/calcul.mjs', chercher: 'age >= 18', remplacer: 'age > 18', description: 'limite décalée' },
    { id: 'M2', fichier: 'src/calcul.mjs', chercher: 'n * 2', remplacer: 'n * 3', description: 'non testé' },
    { id: 'M3', fichier: 'test.mjs', chercher: 'majeur(17)', remplacer: 'false' },
    { id: 'M4', fichier: 'src/calcul.mjs', chercher: 'export', remplacer: 'x' },
  ]);
  const r = appforge(d, ['mutants', 'T-01']);
  assert.equal(r.code, 1);
  assert.match(r.out, /détecté\s+M1/);
  assert.match(r.out, /SURVIVANT\s+M2/);
  assert.match(r.out, /INVALIDE\s+M3/);
  assert.match(r.out, /INVALIDE\s+M4 : .*2 fois/);
  assert.equal(readFileSync(join(d, 'src', 'calcul.mjs'), 'utf8'), avant);
  const m = JSON.parse(readFileSync(join(d, 'projet', 'evaluations', 'T-01.mutants.json'), 'utf8')).mutants;
  assert.deepEqual(m.map((x) => x.detecte), [true, false, null, null]);
});

test('mutants : tous détectés → validation possible ; un survivant la refuse', () => {
  const d = projetAvecCode();
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  ecrireMutants(d, [{ id: 'M2', fichier: 'src/calcul.mjs', chercher: 'n * 2', remplacer: 'n * 3' }]);
  assert.equal(appforge(d, ['mutants', 'T-01']).code, 1);
  assert.equal(appforge(d, ['taches', 'valider', 'T-01']).code, 6);
  ecrireMutants(d, [{ id: 'M1', fichier: 'src/calcul.mjs', chercher: 'age >= 18', remplacer: 'age > 18' }]);
  assert.equal(appforge(d, ['mutants', 'T-01']).code, 0);
  assert.equal(appforge(d, ['taches', 'valider', 'T-01']).code, 0);
});

test('mutants : refuse de conclure si les tests échouent déjà', () => {
  const d = projetAvecCode();
  writeFileSync(join(d, 'test.mjs'), 'process.exit(1);\n');
  ecrireMutants(d, [{ id: 'M1', fichier: 'src/calcul.mjs', chercher: 'age >= 18', remplacer: 'age > 18' }]);
  assert.equal(appforge(d, ['mutants', 'T-01']).code, 4);
});

// ---------- avec-serveur ----------
test('avec-serveur : démarre, donne APP_URL à la commande, arrête, rend son code', () => {
  const d = projet();
  writeFileSync(join(d, 'serveur.mjs'), "import { createServer } from 'node:http';\ncreateServer((q, r) => r.end('bonjour')).listen(Number(process.argv[2]), '127.0.0.1');\n");
  writeFileSync(join(d, 'client.mjs'), "const t = await (await fetch(process.env.APP_URL)).text();\nconsole.log(t);\nprocess.exit(t === 'bonjour' ? 7 : 1);\n");
  const r = appforge(d, ['avec-serveur', '--serveur', 'node serveur.mjs {PORT}', '--attente', '20', '--', 'node', 'client.mjs']);
  assert.equal(r.code, 7);
  assert.match(r.out, /bonjour/);
  const ko = appforge(d, ['avec-serveur', '--serveur', 'node -e "process.exit(3)"', '--attente', '3', '--', 'node', 'client.mjs']);
  assert.equal(ko.code, 1);
  assert.match(ko.err, /n'a pas répondu/);
});

// ---------- architecture ----------
test('architecture : analyse vide = échec explicite ; violations listées', () => {
  const vide = interpreter({ summary: { totalCruised: 0, violations: [] } }, 5);
  assert.equal(vide.vide, true);
  assert.match(vide.pb[0], /typescript@\^6/);
  const r = interpreter({ summary: { totalCruised: 9, violations: [{ from: 'src/features/a/x.ts', to: 'src/features/b/interne.ts', rule: { name: 'pas-d-interne', severity: 'error' } }, { from: 'a', to: 'b', rule: { name: 'info', severity: 'warn' } }] } }, 9);
  assert.deepEqual(r.pb, ['pas-d-interne : src/features/a/x.ts → src/features/b/interne.ts']);
  assert.match(interpreter({ summary: { totalCruised: 2, violations: [] } }, 10).pb[0], /Seulement 2/);
});

test('architecture : fiches feature.json contrôlées', () => {
  const d = projet();
  const f = join(d, 'src', 'features', 'liste');
  mkdirSync(f, { recursive: true });
  assert.equal(verifierFiches(d).length, 2); // ni index.ts ni feature.json
  writeFileSync(join(f, 'index.ts'), 'export {};\n');
  writeFileSync(join(f, 'feature.json'), JSON.stringify({ id: 'autre', nom: 'Liste', resume: '{{à remplir}}', ouModifier: [{ fichier: 'src/features/liste/absent.ts' }], tests: ['tests/e2e/liste.spec.ts'] }));
  assert.equal(verifierFiches(d).length, 4);
  writeFileSync(join(f, 'feature.json'), JSON.stringify({ id: 'liste', nom: 'Liste', resume: 'La liste commune.', ouModifier: [{ fichier: 'src/features/liste/index.ts' }], tests: [] }));
  assert.deepEqual(verifierFiches(d), []);
  const r = appforge(d, ['architecture']);
  assert.equal(r.code, 2);
  assert.match(r.err, /dependency-cruiser/);
});

test('un plan sans statut est lu comme « tout à faire »', () => {
  const d = projet({ verrouiller: false });
  const r = appforge(d, ['etat', 'situation']);
  assert.equal(JSON.parse(r.out).compte.a_faire, 4);
});
