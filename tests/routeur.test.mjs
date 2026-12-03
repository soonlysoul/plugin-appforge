import test from 'node:test';
import assert from 'node:assert/strict';
import { appforge, projet } from './outils.mjs';
import { choisir, moyensPour } from '../scripts/lib/routeur.mjs';

test('routeur : petit morceau léger, gros morceau fort, le juge ne descend pas', () => {
  assert.equal(choisir({ role: 'developpeur', complexite: 2 }).modele, 'sonnet');
  assert.equal(choisir({ role: 'developpeur', complexite: 5 }).modele, 'opus');
  assert.equal(choisir({ role: 'evaluateur', complexite: 2 }).modele, 'opus');
  assert.equal(choisir({ role: 'evaluateur', complexite: 2, profil: 'econome' }).modele, 'sonnet');
  assert.equal(choisir({ role: 'evaluateur', complexite: 5, profil: 'econome' }).modele, 'opus');
  assert.deepEqual([choisir({ role: 'developpeur', complexite: 5, profil: 'econome' }).modele, choisir({ role: 'developpeur', complexite: 5, profil: 'econome' }).effort], ['sonnet', 'high']);
  assert.equal(choisir({ role: 'redacteur' }).modele, 'sonnet');
  assert.equal(choisir({ role: 'analyste', profil: 'econome' }).modele, 'haiku');
  assert.equal(choisir({ role: 'developpeur', profil: 'qualite' }).modele, null);
  assert.throws(() => choisir({ role: 'inconnu' }));
});

test('routeur : après un échec les moyens montent, quel que soit le profil', () => {
  for (const profil of ['econome', 'equilibre']) {
    assert.deepEqual([choisir({ role: 'developpeur', complexite: 1, essai: 2, profil }).modele, choisir({ role: 'developpeur', complexite: 1, essai: 2, profil }).effort], ['opus', 'high']);
    assert.equal(choisir({ role: 'evaluateur', complexite: 1, essai: 2, profil }).modele, 'opus');
  }
  assert.equal(choisir({ role: 'developpeur', essai: 3 }).modele, 'opus');
  assert.equal(choisir({ role: 'developpeur', essai: 3, meilleurAutorise: true, meilleurModele: 'fable' }).modele, 'fable');
  assert.equal(choisir({ role: 'developpeur', essai: 3, meilleurAutorise: true }).modele, null); // meilleur = celui de la conversation
});

test('routeur : profil du projet, modèle imposé, et « suivante » donne les moyens', () => {
  const d = projet();
  assert.equal(JSON.parse(appforge(d, ['taches', 'suivante']).out).moyens.developpeur.modele, 'sonnet');
  assert.equal(appforge(d, ['routeur', 'profil', 'qualite']).code, 0);
  assert.equal(JSON.parse(appforge(d, ['taches', 'suivante']).out).moyens.developpeur.modele, null);
  assert.equal(appforge(d, ['routeur', 'profil', 'nimporte']).code, 1);
  assert.match(appforge(d, ['routeur']).out, /qualité maximale/);
  const m = moyensPour({ complexite: 5 }, 1, { plan: { modele: 'haiku' } });
  assert.deepEqual([m.developpeur.modele, m.evaluateur.modele], ['haiku', 'haiku']);
  assert.equal(moyensPour({ complexite: 5 }, 2, { plan: { modele: 'haiku' } }).developpeur.modele, 'opus');
});

test('réglages : l\'ancienne interdiction sur taches.json est retirée (elle bloquait le plan sous bac à sable)', async () => {
  const { fusionner, verifierReglages } = await import('../scripts/reglages.mjs');
  const { readFileSync } = await import('node:fs');
  const modele = JSON.parse(readFileSync(new URL('../templates/settings.json', import.meta.url), 'utf8'));
  const ancien = { permissions: { deny: ['Edit(/projet/taches.json)', 'Bash(sudo *)'] } };
  assert.equal(verifierReglages({ permissions: { allow: ['Bash(appforge *)'], deny: ['Read(./.env)', 'Edit(/projet/taches.json)'] } }).length, 1);
  const r = fusionner(ancien, modele, { bac: true });
  assert.ok(!r.permissions.deny.includes('Edit(/projet/taches.json)') && r.permissions.deny.includes('Bash(sudo *)'));
  assert.deepEqual(verifierReglages(r), []);
});
