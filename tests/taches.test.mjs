import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, ecrireRapport, lancer, lireTaches, planSimple, projet, tranche } from './outils.mjs';
import { empreinte, palier, suivante, suiteApresEchec, trouverCycle, verifierPlan } from '../scripts/lib/taches.mjs';

test('verifierPlan accepte un plan correct', () => {
  assert.deepEqual(verifierPlan(planSimple()), []);
});

test('verifierPlan signale les défauts de forme', () => {
  const p = planSimple();
  p.tranches[0].preuve = '';
  p.tranches[1].dependances = ['T-99'];
  p.tranches[2].complexite = 8;
  p.tranches[3].type = 'bidule';
  const pb = verifierPlan(p).join('\n');
  assert.match(pb, /T-01 : preuve manquante/);
  assert.match(pb, /dépend de T-99, qui n'existe pas/);
  assert.match(pb, /à redécouper/);
  assert.match(pb, /type « bidule » inconnu/);
});

test('verifierPlan détecte une boucle de dépendances', () => {
  const p = planSimple();
  p.tranches[0].dependances = ['T-02'];
  assert.ok(trouverCycle(p.tranches));
  assert.match(verifierPlan(p).join('\n'), /Dépendances en boucle/);
});

test('une tranche de type humain peut ne pas avoir de preuve', () => {
  const p = planSimple();
  p.tranches.push(tranche('T-05', { type: 'humain', preuve: '' }));
  assert.deepEqual(verifierPlan(p), []);
});

test('suivante : plan non verrouillé', () => {
  assert.equal(suivante(planSimple()).action, 'plan');
});

test('paliers d\'escalade (D-31)', () => {
  assert.equal(palier(1).effort, 'normal');
  assert.equal(palier(2).effort, 'monte');
  assert.equal(palier(2).contexte_neuf, false);
  assert.equal(palier(3).contexte_neuf, true);
  assert.equal(palier(3).renfort, true);
});

test('tri des échecs (D-32) : un échec hors code bloque tout de suite', () => {
  for (const type of ['environnement', 'secret', 'decision']) assert.equal(suiteApresEchec({ essais: 1 }, type).suite, 'bloquee');
  assert.equal(suiteApresEchec({ essais: 1 }, 'code').suite, 'reessayer');
  assert.equal(suiteApresEchec({ essais: 1 }, 'code').palier.essai, 2);
  assert.equal(suiteApresEchec({ essais: 2 }, 'code').palier.renfort, true);
  assert.equal(suiteApresEchec({ essais: 3 }, 'code').suite, 'bloquee');
  assert.throws(() => suiteApresEchec({ essais: 1 }, 'autre'));
});

test('verrouiller refuse un plan incorrect et fige un plan correct', () => {
  const mauvais = planSimple();
  mauvais.tranches[0].criteres = [];
  const d1 = projet({ plan: mauvais, verrouiller: false });
  const r1 = appforge(d1, ['taches', 'verrouiller']);
  assert.notEqual(r1.code, 0);
  assert.match(r1.err, /aucun critère/);

  const d = projet();
  const t = lireTaches(d);
  assert.equal(t.verrouille, true);
  assert.equal(t.empreinte, empreinte(t));
  assert.ok(t.tranches.every((x) => x.statut === 'a_faire' && x.essais === 0));
});

test('modification à la main après verrouillage : détectée et refusée', () => {
  const d = projet();
  const t = lireTaches(d);
  t.tranches[0].criteres = ['Critère affaibli'];
  writeFileSync(join(d, 'projet', 'taches.json'), JSON.stringify(t));
  const r = appforge(d, ['taches', 'suivante']);
  assert.equal(r.code, 3);
  assert.match(r.err, /modifié à la main/);
  // Changer directement un statut reste possible techniquement mais ne passe pas par la preuve : le hook garde-fichiers l'empêche (T6).
});

test('cycle normal : demarrer, valider avec preuve et rapport, tranche suivante', () => {
  const d = projet();
  let s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'tranche');
  assert.equal(s.tranche.id, 'T-01');
  assert.equal(s.palier.essai, 1);

  // T-02 dépend de T-01 : refus.
  assert.notEqual(appforge(d, ['taches', 'demarrer', 'T-02']).code, 0);

  assert.equal(appforge(d, ['taches', 'demarrer', 'T-01']).code, 0);
  assert.equal(lireTaches(d).tranches[0].essais, 1);
  // Redémarrer la même tranche sans échec ne consomme pas d'essai.
  assert.match(appforge(d, ['taches', 'demarrer', 'T-01']).out, /Reprise/);
  assert.equal(lireTaches(d).tranches[0].essais, 1);
  // Une seule tranche à la fois.
  assert.notEqual(appforge(d, ['taches', 'demarrer', 'T-03']).code, 0);

  // Sans rapport d'évaluation : refus.
  let v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 5);
  assert.match(v.err, /pas de rapport/);
  // Rapport refusé : refus.
  ecrireRapport(d, 'T-01', 'refusé');
  v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 5);
  assert.match(v.err, /refusé la tranche/);
  // Rapport accepté : validée.
  ecrireRapport(d, 'T-01', 'accepté');
  v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 0, v.err);
  assert.equal(lireTaches(d).tranches[0].statut, 'validee');
  assert.match(readFileSync(join(d, 'projet', 'PROGRESSION.md'), 'utf8'), /T-01 validée/);

  s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.tranche.id, 'T-02');
});

test('valider refuse si la preuve échoue', () => {
  const p = planSimple();
  p.tranches[0].preuve = 'node -e "console.log(\'test rouge\'); process.exit(1)"';
  const d = projet({ plan: p });
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  const v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 4);
  assert.match(v.err, /la preuve a échoué/);
  assert.match(v.err, /test rouge/);
  assert.equal(lireTaches(d).tranches[0].statut, 'en_cours');
});

test('valider refuse un rapport plus ancien que l\'essai en cours', async () => {
  const d = projet();
  ecrireRapport(d, 'T-01');
  await new Promise((r) => setTimeout(r, 30));
  appforge(d, ['taches', 'demarrer', 'T-01']);
  const v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 5);
  assert.match(v.err, /date d'avant cet essai/);
});

test('valider refuse si un mutant n\'a pas été détecté', () => {
  const d = projet();
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  const fm = join(d, 'projet', 'evaluations', 'T-01.mutants.json');
  writeFileSync(fm, JSON.stringify({ mutants: [{ id: 'M1', detecte: true }, { id: 'M2', detecte: false }] }));
  let v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 6);
  assert.match(v.err, /M2/);
  writeFileSync(fm, JSON.stringify({ mutants: [{ id: 'M1', detecte: true }, { id: 'M2', detecte: true }] }));
  v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 0, v.err);
});

test('trois échecs de code : paliers puis blocage, et la tranche indépendante reste faisable', () => {
  const d = projet();
  const echec = () => JSON.parse(appforge(d, ['taches', 'echec', 'T-01', '--type', 'code', '--raison', 'le test ne passe pas']).out);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  let e = echec();
  assert.equal(e.suite, 'reessayer');
  assert.equal(e.palier.essai, 2);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  e = echec();
  assert.equal(e.palier.essai, 3);
  assert.equal(e.palier.contexte_neuf, true);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  assert.equal(lireTaches(d).tranches[0].essais, 3);
  e = echec();
  assert.equal(e.suite, 'bloquee');
  assert.equal(lireTaches(d).tranches[0].statut, 'bloquee');
  assert.match(readFileSync(join(d, 'projet', 'BLOCAGES.md'), 'utf8'), /## T-01[\s\S]*Statut : ouvert/);
  // T-03 ne dépend de rien : elle reste faisable (D-08).
  assert.equal(e.prochaine.action, 'tranche');
  assert.equal(e.prochaine.tranche.id, 'T-03');
  // Une fois T-03 validée, plus rien n'est faisable : arrêt.
  appforge(d, ['taches', 'demarrer', 'T-03']);
  ecrireRapport(d, 'T-03');
  assert.equal(appforge(d, ['taches', 'valider', 'T-03']).code, 0);
  const s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'bloque');
  assert.deepEqual(s.bloquees, ['T-01']);
  // Déblocage.
  assert.equal(appforge(d, ['taches', 'debloquer', 'T-01']).code, 0);
  assert.equal(JSON.parse(appforge(d, ['taches', 'suivante']).out).tranche.id, 'T-01');
});

test('un échec d\'environnement bloque sans réessai', () => {
  const d = projet();
  appforge(d, ['taches', 'demarrer', 'T-01']);
  const e = JSON.parse(appforge(d, ['taches', 'echec', 'T-01', '--type', 'environnement', '--raison', 'navigateur absent']).out);
  assert.equal(e.suite, 'bloquee');
  assert.equal(lireTaches(d).tranches[0].essais, 1);
});

test('jalon : atteint quand tout est validé, validé par l\'utilisateur, puis terminé', () => {
  const p = planSimple();
  p.tranches = [tranche('T-01'), tranche('T-02', { jalon: 2 })];
  const d = projet({ plan: p, git: true });
  assert.notEqual(appforge(d, ['taches', 'jalon-valider', '1']).code, 0);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  assert.match(appforge(d, ['taches', 'valider', 'T-01']).out, /Jalon 1 .* atteint/);
  let s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'jalon');
  const r = appforge(d, ['taches', 'jalon-valider', '1']);
  assert.equal(r.code, 0, r.err);
  assert.match(lancer(d, 'git', ['tag']).out, /appforge-jalon-1/);
  s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.tranche.id, 'T-02');
  appforge(d, ['taches', 'demarrer', 'T-02']);
  ecrireRapport(d, 'T-02');
  appforge(d, ['taches', 'valider', 'T-02']);
  appforge(d, ['taches', 'jalon-valider', '2']);
  assert.equal(JSON.parse(appforge(d, ['taches', 'suivante']).out).action, 'termine');
});

test('tranche humaine et dépense : attendent l\'utilisateur', () => {
  const p = planSimple();
  p.tranches = [tranche('T-01', { type: 'humain', preuve: '' }), tranche('T-02', { depense: 'environ 5 € par mois' })];
  const d = projet({ plan: p });
  // T-02 demande un accord de dépense ; T-01 est humaine : rien d'automatique.
  let s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'humain');
  assert.notEqual(appforge(d, ['taches', 'valider', 'T-01']).code, 0);
  assert.equal(appforge(d, ['taches', 'valider', 'T-01', '--humain']).code, 0);
  s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'humain');
  assert.match(s.message, /dépense/);
  appforge(d, ['taches', 'accord', 'T-02']);
  s = JSON.parse(appforge(d, ['taches', 'suivante']).out);
  assert.equal(s.action, 'tranche');
});

test('ajouter : complète un plan verrouillé sans réécrire l\'existant', () => {
  const d = projet();
  const f = join(d, 'ajout.json');
  writeFileSync(f, JSON.stringify({ tranches: [tranche('T-01')] }));
  assert.notEqual(appforge(d, ['taches', 'ajouter', f]).code, 0);
  writeFileSync(f, JSON.stringify({ jalons: [{ n: 3, nom: 'Bonus' }], tranches: [tranche('T-05', { jalon: 3, type: 'retouche' })] }));
  const r = appforge(d, ['taches', 'ajouter', f]);
  assert.equal(r.code, 0, r.err);
  assert.equal(appforge(d, ['taches', 'integrite']).code, 0);
  assert.equal(lireTaches(d).tranches.length, 5);
});

test('annuler-travail met le code de côté sans toucher au dossier projet/', () => {
  const d = projet({ git: true });
  appforge(d, ['taches', 'demarrer', 'T-01']);
  mkdirSync(join(d, 'src'));
  writeFileSync(join(d, 'src', 'brouillon.ts'), 'export const x = 1;\n');
  const r = appforge(d, ['taches', 'annuler-travail', 'T-01']);
  assert.equal(r.code, 0, r.err);
  assert.equal(existsSync(join(d, 'src', 'brouillon.ts')), false);
  assert.equal(lireTaches(d).tranches[0].statut, 'en_cours');
  assert.match(lancer(d, 'git', ['stash', 'list']).out, /T-01 abandonnée/);
});

test('une retouche ajoutée passe avant la suite du plan', () => {
  const d = projet();
  writeFileSync(join(d, 'r.json'), JSON.stringify({ tranches: [tranche('T-05', { type: 'retouche', jalon: 1 })] }));
  assert.equal(appforge(d, ['taches', 'ajouter', 'r.json']).code, 0);
  assert.equal(JSON.parse(appforge(d, ['taches', 'suivante']).out).tranche.id, 'T-05');
});
