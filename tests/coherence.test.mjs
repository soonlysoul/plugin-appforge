import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, planSimple, projet, tranche } from './outils.mjs';
import { verifierCoherence } from '../scripts/coherence.mjs';
import { bacASableDisponible, fusionner, verifierReglages } from '../scripts/reglages.mjs';
import { lirePrd } from '../scripts/lib/prd.mjs';
import { PRD } from './plan.test.mjs';

const plan = (tranches) => ({ ...planSimple(), jalons: [{ n: 1, nom: 'Premier' }], tranches });
const complet = () => plan([tranche('T-01', { type: 'socle', exigences: [], ecrans: ['liste'] }), tranche('T-02', { exigences: ['E-01', 'E-02'], ecrans: ['ajout', 'liste'], dependances: ['T-01'], preuve: 'npm run verifier' })]);

test('plan cohérent : aucune erreur', () => {
  const r = verifierCoherence({ prd: lirePrd(PRD), taches: complet(), ecransMaquette: ['liste', 'ajout'], fichiersPhases: ['jalon-1-premier.md'] });
  assert.deepEqual(r.erreurs, []);
  assert.deepEqual(r.avertissements, []);
});

test('détecte une exigence indispensable sans tranche', () => {
  const t = complet();
  t.tranches[1].exigences = ['E-02'];
  const r = verifierCoherence({ prd: lirePrd(PRD), taches: t, ecransMaquette: ['liste', 'ajout'], fichiersPhases: ['jalon-1-x.md'] });
  assert.equal(r.erreurs.length, 1);
  assert.match(r.erreurs[0], /Exigence E-01 .*indispensable.* aucune tranche/);
});

test('une exigence « important » sans tranche est un point d\'attention, « plus tard » est ignorée', () => {
  const t = complet();
  t.tranches[1].exigences = ['E-01'];
  const r = verifierCoherence({ prd: lirePrd(PRD), taches: t, ecransMaquette: ['liste', 'ajout'], fichiersPhases: ['jalon-1-x.md'] });
  assert.deepEqual(r.erreurs, []);
  assert.equal(r.avertissements.length, 1);
  assert.match(r.avertissements[0], /E-02/);
});

test('détecte un écran non couvert, un écran inconnu et une exigence inexistante', () => {
  const t = complet();
  t.tranches[1].ecrans = ['liste', 'reglages'];
  t.tranches[1].exigences.push('E-42');
  const r = verifierCoherence({ prd: lirePrd(PRD), taches: t, ecransMaquette: ['liste', 'ajout', 'aide'], fichiersPhases: ['jalon-1-x.md'] });
  const e = r.erreurs.join('\n');
  assert.match(e, /Écran « ajout » : aucune tranche ne le construit/);
  assert.match(e, /Écran « aide » : aucune tranche ne le construit/);
  assert.match(e, /écran « reglages » inconnu/);
  assert.match(e, /exigence E-42 absente du PRD/);
});

test('reprend les défauts du PRD et du plan (boucle, jalon vide)', () => {
  const t = complet();
  t.jalons.push({ n: 2, nom: 'Vide' });
  t.tranches[0].dependances = ['T-02'];
  const r = verifierCoherence({ prd: lirePrd(PRD.replace('Priorité : important', 'Priorité : bof')), taches: t, ecransMaquette: [], fichiersPhases: [] });
  const e = r.erreurs.join('\n');
  assert.match(e, /PRD : E-02 : priorité « bof »/);
  assert.match(e, /Dépendances en boucle/);
  assert.match(e, /Jalon 2 « Vide » : aucune tranche/);
  assert.match(r.avertissements.join('\n'), /phases\/jalon-1/);
});

test('commande coherence sur un projet : les états d\'écran de la maquette suivent leur écran', () => {
  const d = projet({ plan: complet(), verrouiller: false });
  writeFileSync(join(d, 'projet', 'PRD.md'), PRD);
  mkdirSync(join(d, 'projet', 'maquette'));
  writeFileSync(join(d, 'projet', 'maquette', 'index.html'), '<!-- data-ecran="exemple" --><section data-ecran="liste"></section><section data-ecran="liste-vide"></section><section data-ecran="ajout"></section>');
  mkdirSync(join(d, 'projet', 'phases'));
  writeFileSync(join(d, 'projet', 'phases', 'jalon-1-premier.md'), '# Jalon 1\n');
  const r = appforge(d, ['coherence']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Plan cohérent/);
  writeFileSync(join(d, 'projet', 'maquette', 'index.html'), '<section data-ecran="liste"></section><section data-ecran="ajout"></section><section data-ecran="profil"></section>');
  const r2 = appforge(d, ['coherence']);
  assert.equal(r2.code, 1);
  assert.match(r2.out, /Écran « profil » : aucune tranche/);
});

test('reglages : fusion sans doublon, règles existantes conservées', () => {
  const modele = JSON.parse(readFileSync(new URL('../templates/settings.json', import.meta.url), 'utf8'));
  const existant = { permissions: { allow: ['Bash(appforge *)', 'Bash(make *)'] }, model: 'x' };
  const avec = fusionner(existant, modele, { bac: true, domaines: ['api.exemple.com'] });
  assert.equal(avec.model, 'x');
  assert.equal(avec.permissions.allow.filter((r) => r === 'Bash(appforge *)').length, 1);
  assert.ok(avec.permissions.allow.includes('Bash(make *)'));
  assert.ok(avec.permissions.deny.includes('Read(./.env)'));
  assert.equal(avec.sandbox.enabled, true);
  assert.equal(avec.sandbox.allowUnsandboxedCommands, false);
  assert.ok(avec.sandbox.network.allowedDomains.includes('api.exemple.com'));
  assert.deepEqual(verifierReglages(avec), []);
  const sans = fusionner(existant, modele, { bac: false });
  assert.deepEqual(sans.sandbox, { enabled: false });
  assert.deepEqual(verifierReglages(sans), []);
});

test('reglages verifier signale les réglages dangereux ou incomplets', () => {
  const pb = verifierReglages({ permissions: { allow: ['Bash(npm *)', 'pas une règle !'], defaultMode: 'bypassPermissions' }, sandbox: { enabled: true } }).join('\n');
  assert.match(pb, /Règle mal formée/);
  assert.match(pb, /appforge/);
  assert.match(pb, /\.env/);
  assert.doesNotMatch(pb, /taches\.json/); // plus exigée : elle bloquait le plan sous bac à sable
  assert.match(pb, /bypassPermissions/);
  assert.match(pb, /contournable/);
});

test('reglages appliquer : fichier généré et valide, adapté à la machine', () => {
  const d = projet({ plan: null });
  const r = appforge(d, ['reglages', 'appliquer', '--domaines', 'api.expo.dev']);
  assert.equal(r.code, 0, r.err);
  assert.equal(appforge(d, ['reglages', 'verifier']).code, 0);
  const s = JSON.parse(readFileSync(join(d, '.claude', 'settings.json'), 'utf8'));
  assert.equal(s.sandbox.enabled, bacASableDisponible().disponible);
  if (s.sandbox.enabled) assert.ok(s.sandbox.network.allowedDomains.includes('api.expo.dev'));
  assert.ok(s.permissions.allow.includes('Edit(/projet/**)'), 'règle posée à l\'init conservée');
  assert.match(appforge(d, ['reglages', 'apercu']).out, /Toujours interdit/);
  if (!bacASableDisponible().disponible) assert.notEqual(appforge(d, ['reglages', 'appliquer', '--bac-a-sable', 'oui']).code, 0);
});

test('modèles de projet : AGENTS.md, CLAUDE.md, gitignore, env.example, fichiers de stack', () => {
  const d = projet({ plan: null });
  for (const [nom, cible] of [['AGENTS.md', 'AGENTS.md'], ['CLAUDE.md', 'CLAUDE.md'], ['gitignore', '.gitignore'], ['env.example', '.env.example'], ['dependency-cruiser.cjs', '.dependency-cruiser.cjs'], ['stacks/nextjs-sqlite/playwright.config.ts', 'playwright.config.ts'], ['CONVENTIONS.md', 'projet/CONVENTIONS.md']]) {
    assert.equal(appforge(d, ['etat', 'modele', nom]).code, 0, nom);
    assert.ok(readFileSync(join(d, cible), 'utf8').length > 10, cible);
  }
  assert.match(readFileSync(join(d, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md/);
  assert.match(readFileSync(join(d, '.gitignore'), 'utf8'), /^\.env$/m);
});
