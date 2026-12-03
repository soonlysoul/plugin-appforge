import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, projet } from './outils.mjs';
import { lirePrd } from '../scripts/lib/prd.mjs';
import { texteIndex } from '../scripts/plan.mjs';

export const PRD = `# Exigences — Courses

## Écrans

| Écran | Identifiant | Rôle |
|---|---|---|
| Liste | liste | Voir et cocher les articles |
| Ajout | ajout | Ajouter un article |

## Exigences

### E-01 — Ajouter un article
- Priorité : indispensable
- Écrans : ajout, liste
- En tant que personne qui fait les courses, je veux ajouter un article.
- Vérifiable quand : l'article apparaît en haut de la liste.

### E-02 — Cocher un article
- Priorité : important
- Écrans : liste
- Vérifiable quand : l'article coché est barré.

### E-03 — Partager la liste
- Priorité : plus tard
- Écrans : aucun
- Vérifiable quand : une autre personne voit la liste.
`;

test('lirePrd : écrans, exigences, priorités', () => {
  const p = lirePrd(PRD);
  assert.deepEqual(p.problemes, []);
  assert.deepEqual(p.ecrans.map((e) => e.id), ['liste', 'ajout']);
  assert.deepEqual(p.exigences.map((e) => [e.id, e.priorite]), [['E-01', 'indispensable'], ['E-02', 'important'], ['E-03', 'plus tard']]);
  assert.deepEqual(p.exigences[0].ecrans, ['ajout', 'liste']);
  assert.deepEqual(p.exigences[2].ecrans, []);
});

test('lirePrd : signale les défauts de forme', () => {
  const p = lirePrd(PRD.replace('Priorité : important', 'Priorité : moyen').replace('- Écrans : liste\n- Vérifiable quand : l\'article coché est barré.', '- Écrans : panier').replace('### E-03', '### E-01'));
  const t = p.problemes.join('\n');
  assert.match(t, /E-02 : priorité « moyen »/);
  assert.match(t, /E-02 : ligne « Vérifiable quand : » manquante/);
  assert.match(t, /E-02 : écran « panier » absent/);
  assert.match(t, /E-01 est utilisé deux fois/);
});

test('plan decisions : index généré depuis les fiches, le modèle est ignoré', () => {
  const d = projet({ plan: null });
  mkdirSync(join(d, 'projet', 'decisions'));
  writeFileSync(join(d, 'projet', 'decisions', '000-modele.md'), '# 000 — Modèle\n');
  writeFileSync(join(d, 'projet', 'decisions', '001-outils.md'), '# 001 — Application web\n\n- Date : 2026-12-03\n- Statut : acceptée\n- Décidée par : l\'utilisateur\n- Fonctionnalités concernées : toutes\n');
  writeFileSync(join(d, 'projet', 'decisions', '002-comptes.md'), '# 002 — Pas de compte\n\n- Date : 2026-12-03\n- Statut : proposée\n- Décidée par : Claude (à confirmer)\n');
  assert.match(appforge(d, ['plan', 'decisions']).out, /2 décision/);
  const t = readFileSync(join(d, 'projet', 'DECISIONS.md'), 'utf8');
  assert.match(t, /\| 001 \| \[Application web\]\(decisions\/001-outils\.md\) \| acceptée \| l'utilisateur \| toutes \| 2026-12-03 \|/);
  assert.match(t, /\| 002 \| \[Pas de compte\]/);
  assert.doesNotMatch(t, /Modèle/);
});

test('plan index : tableau par jalon et graphe de dépendances, régénérables', () => {
  const d = projet();
  writeFileSync(join(d, 'projet', 'PLAN.md'), '# Plan\n\nTexte écrit à la main.\n\n<!-- appforge:index:debut -->\nancien\n<!-- appforge:index:fin -->\n\nSuite conservée.\n');
  assert.equal(appforge(d, ['plan', 'index']).code, 0);
  let t = readFileSync(join(d, 'projet', 'PLAN.md'), 'utf8');
  assert.match(t, /Texte écrit à la main/);
  assert.match(t, /Suite conservée/);
  assert.doesNotMatch(t, /ancien/);
  assert.match(t, /### Jalon 1 — Premier/);
  assert.match(t, /flowchart LR/);
  assert.match(t, /T01 --> T02/);
  assert.match(t, /T02 --> T04/);
  appforge(d, ['plan', 'index']);
  assert.equal(readFileSync(join(d, 'projet', 'PLAN.md'), 'utf8'), t, 'idempotent');
});

test('texteIndex reflète les statuts', () => {
  const t = texteIndex({ jalons: [{ n: 1, nom: 'A', statut: 'atteint' }], tranches: [{ id: 'T-01', titre: 'X', type: 'socle', jalon: 1, statut: 'validee', exigences: [], dependances: [] }] });
  assert.match(t, /Jalon 1 — A \(à essayer\)/);
  assert.match(t, /✅ validée/);
});
