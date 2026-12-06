// Le contrôle « npm run valider » : la validation stricte du plugin ne doit rien signaler d'autre
// que l'avertissement connu sur le dossier bin/ (décision de l'utilisateur, docs/QUESTIONS.md, Q-27).
import test from 'node:test';
import assert from 'node:assert/strict';
import { jugerValidation } from './valider.mjs';

const CONNU = { path: 'bin', message: 'claude.ai refuses a plugin with files in its bin/ folder, though Claude Code loads it. To publish there, move the files to another folder and run them by path.', code: null };
const partie = (extra = {}) => ({ file: '/x', type: 'plugin', errors: [], warnings: [], notes: [], ...extra });
const rapport = (extra = {}) => ({ success: false, strict: true, manifest: partie({ type: 'marketplace' }), contents: [partie({ warnings: [CONNU] })], ...extra });

test('valider : seul l\'avertissement connu sur bin/ → accepté', () => {
  const r = jugerValidation(rapport());
  assert.equal(r.ok, true, r.problemes.join('\n'));
  assert.deepEqual(r.problemes, []);
  assert.equal(r.connus, 1);
});

test('valider : aucun avertissement du tout → accepté', () => {
  const r = jugerValidation(rapport({ success: true, contents: [partie()] }));
  assert.equal(r.ok, true);
  assert.equal(r.connus, 0);
});

test('valider : un autre avertissement → refusé, et il est cité', () => {
  const autre = { path: 'skills/creer/SKILL.md', message: 'Unknown frontmatter field "foo"', code: null };
  const r = jugerValidation(rapport({ contents: [partie({ warnings: [CONNU, autre] })] }));
  assert.equal(r.ok, false);
  assert.equal(r.problemes.length, 1);
  assert.match(r.problemes[0], /skills\/creer\/SKILL\.md/);
  assert.match(r.problemes[0], /Unknown frontmatter field/);
});

test('valider : un avertissement sur le manifeste → refusé', () => {
  const r = jugerValidation(rapport({ manifest: partie({ type: 'marketplace', warnings: [{ path: 'plugins[0]', message: 'missing description', code: null }] }) }));
  assert.equal(r.ok, false);
  assert.match(r.problemes[0], /missing description/);
});

test('valider : une erreur → refusé, même avec le seul avertissement connu', () => {
  const r = jugerValidation(rapport({ contents: [partie({ warnings: [CONNU], errors: [{ path: 'hooks/hooks.json', message: 'Invalid JSON' }] })] }));
  assert.equal(r.ok, false);
  assert.match(r.problemes[0], /erreur/i);
  assert.match(r.problemes[0], /Invalid JSON/);
});

test('valider : un avertissement sur bin/ mais avec un autre texte → refusé (on ne laisse passer que le message connu)', () => {
  const r = jugerValidation(rapport({ contents: [partie({ warnings: [{ path: 'bin', message: 'bin/appforge is not executable', code: null }] })] }));
  assert.equal(r.ok, false);
  assert.match(r.problemes[0], /not executable/);
});

test('valider : validation non stricte, rapport vide ou illisible → refusé (on ne peut rien conclure)', () => {
  assert.equal(jugerValidation(rapport({ strict: false })).ok, false);
  assert.equal(jugerValidation(null).ok, false);
  assert.equal(jugerValidation({}).ok, false);
  assert.equal(jugerValidation({ strict: true, manifest: partie() }).ok, false);
  assert.match(jugerValidation('texte').problemes[0], /illisible|inattendu/i);
});
