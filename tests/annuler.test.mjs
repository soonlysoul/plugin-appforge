import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, ecrireRapport, lancer, lireEtat, lireTaches, projet, tranche } from './outils.mjs';

function valider(d, id) {
  assert.equal(appforge(d, ['taches', 'demarrer', id]).code, 0);
  ecrireRapport(d, id);
  writeFileSync(join(d, `${id}.txt`), 'code de ' + id);
  lancer(d, 'git', ['add', '-A']);
  lancer(d, 'git', ['commit', '-qm', `${id} : faite`]);
  const r = appforge(d, ['taches', 'valider', id]);
  assert.equal(r.code, 0, r.err + r.out);
}
const git = (d, ...a) => lancer(d, 'git', a).out.trim();

test('annuler : sans étape validée, pas de point de retour', () => {
  const d = projet({ git: true });
  const r = appforge(d, ['annuler', 'apercu']);
  assert.equal(r.code, 3);
  assert.match(r.err, /pas de point de retour/);
});

test('valider et echec enregistrent le rapport et l\'état dans git', () => {
  const d = projet({ git: true });
  valider(d, 'T-01');
  assert.equal(git(d, 'status', '--porcelain'), '');
  assert.match(git(d, 'log', '-1', '--format=%s'), /T-01 validée/);
  appforge(d, ['taches', 'demarrer', 'T-02']);
  writeFileSync(join(d, 'brouillon.txt'), 'code en cours');
  appforge(d, ['taches', 'echec', 'T-02', '--type', 'code', '--raison', 'raté']);
  assert.equal(git(d, 'status', '--porcelain'), '?? brouillon.txt', 'le code en cours n\'est pas enregistré, seulement projet/');
});

test('jalon-valider enregistre puis étiquette : le point de retour contient le jalon validé', () => {
  const d = projet({ git: true });
  for (const id of ['T-01', 'T-02', 'T-03']) valider(d, id);
  assert.equal(appforge(d, ['taches', 'jalon-valider', '1']).code, 0);
  const auTag = JSON.parse(git(d, 'show', 'appforge-jalon-1:projet/taches.json'));
  assert.equal(auTag.jalons[0].statut, 'valide');
  assert.equal(git(d, 'status', '--porcelain'), '');
});

test('annuler : aperçu de ce qui serait perdu, puis retour au point validé sans rien détruire', () => {
  const d = projet({ git: true });
  for (const id of ['T-01', 'T-02', 'T-03']) valider(d, id);
  appforge(d, ['taches', 'jalon-valider', '1']);
  assert.match(appforge(d, ['annuler', 'apercu']).out, /rien à annuler/);
  valider(d, 'T-04');
  writeFileSync(join(d, 'ajout.json'), JSON.stringify({ tranches: [tranche('T-05', { jalon: 2, type: 'retouche' })] }));
  assert.equal(appforge(d, ['taches', 'ajouter', 'ajout.json']).code, 0);
  writeFileSync(join(d, 'brouillon.txt'), 'pas enregistré');
  const a = appforge(d, ['annuler', 'apercu']);
  assert.match(a.out, /1 morceau\(x\) construit\(s\) et validé\(s\) depuis : T-04/);
  assert.match(a.out, /ajouté\(s\) au plan depuis.*T-05/);
  assert.match(a.out, /pas encore enregistré/);
  assert.ok(existsSync(join(d, 'T-04.txt')), 'l\'aperçu ne touche à rien');

  appforge(d, ['etat', 'boucle', 'demarrer']);
  const r = appforge(d, ['annuler', 'appliquer']);
  assert.equal(r.code, 0, r.err);
  assert.ok(!existsSync(join(d, 'T-04.txt')) && !existsSync(join(d, 'brouillon.txt')));
  assert.ok(existsSync(join(d, 'T-03.txt')));
  const t = lireTaches(d);
  assert.deepEqual(t.tranches.map((x) => x.statut), ['validee', 'validee', 'validee', 'a_faire']);
  assert.equal(appforge(d, ['taches', 'integrite']).code, 0);
  assert.equal(lireEtat(d).boucle, undefined);
  // rien n'est perdu pour de bon
  const secours = git(d, 'tag', '--list', 'appforge-avant-annulation-*');
  assert.ok(secours);
  assert.match(git(d, 'show', '--stat', '--format=%s', secours), /T-04|ajout|Plan/);
  assert.match(git(d, 'stash', 'list'), /avant retour à l'étape 1/);
  assert.equal(git(d, 'status', '--porcelain'), '');
  assert.match(appforge(d, ['etat', 'resume']).out, /T-04/);
});
