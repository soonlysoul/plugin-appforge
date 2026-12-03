import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, PLUGIN, projet } from './outils.mjs';
import { couleursEnDur, lireTokensCss, tokensUtilises, versJson, versTs } from '../scripts/lib/design.mjs';

function projetAvecMaquette() {
  const d = projet({ plan: null });
  assert.equal(appforge(d, ['etat', 'modele', 'maquette']).code, 0);
  cpSync(join(PLUGIN, 'templates', 'projet', 'DESIGN.md'), join(d, 'projet', 'DESIGN.md'));
  assert.equal(appforge(d, ['design', 'tokens']).code, 0);
  return d;
}

test('lireTokensCss et versJson : familles et noms', () => {
  const t = lireTokensCss(':root { /* --faux: 1; */ --couleur-fond: #fff; --espace-2: 8px; --couleur-texte-discret: #555; }\n@media (prefers-color-scheme: dark) { :root { --couleur-fond: #000; } }');
  assert.equal(t.get('--couleur-fond'), '#fff');
  assert.equal(t.has('--faux'), false);
  assert.deepEqual(versJson(t), { couleur: { fond: '#fff', 'texte-discret': '#555' }, espace: { 2: '8px' } });
  assert.match(versTs(versJson(t)), /"texteDiscret": "#555"/);
  assert.match(versTs(versJson(t)), /"2": 8/);
});

test('couleursEnDur : détecte hex, fonctions et noms, ignore liens, commentaires et lignes marquées', () => {
  const css = ['a { color: #1a2b3c; }', 'b { background: rgb(0, 0, 0); }', 'c { border-color: red; }', 'd { color: var(--couleur-texte); }', '<a href="#bad">x</a>', '/* #ffffff en commentaire */', 'e { color: #fff; } /* couleur-ok : logo */', "const s = { backgroundColor: 'white' };", "titre('Carnet rouge et blanc')"].join('\n');
  const c = couleursEnDur(css);
  assert.deepEqual(c.map((x) => [x.ligne, x.valeur]), [[1, '#1a2b3c'], [2, 'rgb(…)'], [3, 'red'], [8, 'white']]);
});

test('tokensUtilises ignore les commentaires', () => {
  assert.deepEqual(tokensUtilises('/* var(--couleur-…) */\na { color: var(--couleur-x); }').map((t) => t.nom), ['--couleur-x']);
});

test('le modèle de maquette livré est cohérent', () => {
  const d = projetAvecMaquette();
  const r = appforge(d, ['design', 'verifier']);
  assert.equal(r.code, 0, r.out);
  for (const f of ['tokens.css', 'tokens.json', 'index.html', 'cadre.css', 'cadre.js']) assert.ok(existsSync(join(d, 'projet', 'maquette', f)), f);
});

test('design verifier détecte un token inconnu et une couleur en dur', () => {
  const d = projetAvecMaquette();
  const f = join(d, 'projet', 'maquette', 'index.html');
  writeFileSync(f, readFileSync(f, 'utf8').replace('</style>', '.x { color: var(--couleur-inexistante); background: #ff0000; }\n</style>'));
  mkdirSync(join(d, 'src', 'features', 'liste'), { recursive: true });
  writeFileSync(join(d, 'src', 'features', 'liste', 'Liste.tsx'), "export const style = { color: '#123456' };\n");
  writeFileSync(join(d, 'src', 'features', 'liste', 'Liste.test.tsx'), "const attendu = '#abcdef';\n");
  const r = appforge(d, ['design', 'verifier']);
  assert.equal(r.code, 1);
  assert.match(r.out, /Tokens inconnus \(1\)/);
  assert.match(r.out, /--couleur-inexistante/);
  assert.match(r.out, /Couleurs écrites en dur \(2\)/);
  assert.match(r.out, /src\/features\/liste\/Liste\.tsx:1/);
  assert.doesNotMatch(r.out, /Liste\.test/);
});

test('design verifier détecte tokens.json périmé, DESIGN.md absent ou citant un token inconnu', () => {
  const d = projetAvecMaquette();
  const css = join(d, 'projet', 'maquette', 'tokens.css');
  writeFileSync(css, readFileSync(css, 'utf8').replace('--couleur-primaire: #1f5fbf', '--couleur-primaire: #224466'));
  let r = appforge(d, ['design', 'verifier']);
  assert.equal(r.code, 1);
  assert.match(r.out, /tokens\.json pas à jour/);
  appforge(d, ['design', 'tokens']);
  writeFileSync(join(d, 'projet', 'DESIGN.md'), 'Le bouton utilise `--couleur-fantome` et `--couleur-primaire`. Espacements : `--espace-*`.\n');
  r = appforge(d, ['design', 'verifier']);
  assert.match(r.out, /DESIGN\.md cite le token --couleur-fantome/);
  assert.doesNotMatch(r.out, /--espace-/);
});

test('design tokens --ts et design page', () => {
  const d = projetAvecMaquette();
  assert.equal(appforge(d, ['design', 'tokens', '--ts', 'src/shared/tokens.ts']).code, 0);
  assert.match(readFileSync(join(d, 'src', 'shared', 'tokens.ts'), 'utf8'), /export const tokens = /);
  assert.equal(appforge(d, ['design', 'verifier']).code, 0, 'le module de tokens généré n\'est pas contrôlé');
  assert.equal(appforge(d, ['design', 'page']).code, 0);
  const page = readFileSync(join(d, 'projet', 'maquette', 'maquette-autonome.html'), 'utf8');
  assert.doesNotMatch(page, /<link rel="stylesheet"/);
  assert.doesNotMatch(page, /<script src=/);
  assert.match(page, /--couleur-primaire/);
  assert.match(page, /appforgeMaquette/);
});

test('capture maquette : captures ordinateur et mobile de chaque écran (si un navigateur de test est disponible)', (t) => {
  const d = projetAvecMaquette();
  const r = appforge(d, ['capture', 'maquette']);
  appforge(d, ['serveur', 'arreter', '--tous']);
  if (r.code === 2) return t.skip('Playwright absent sur cette machine');
  assert.equal(r.code, 0, r.out + r.err);
  for (const f of ['accueil-ordinateur.png', 'accueil-mobile.png']) assert.ok(existsSync(join(d, 'projet', 'maquette', 'captures', f)), f);
});
