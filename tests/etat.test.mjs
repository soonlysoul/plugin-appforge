import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, ecrireRapport, lireEtat, projet } from './outils.mjs';

test('hors projet : message clair', () => {
  const d = dossierTemp();
  const r = appforge(d, ['etat', 'resume']);
  assert.notEqual(r.code, 0);
  assert.match(r.err, /n'est pas un projet appforge/);
});

test('init crée le dossier projet sans rien écraser', () => {
  const d = dossierTemp();
  assert.equal(appforge(d, ['etat', 'init', '--nom', 'Ma liste']).code, 0);
  for (const f of ['etat.json', 'PROGRESSION.md', 'QUESTIONS.md', 'BLOCAGES.md', 'taches.json']) assert.ok(existsSync(join(d, 'projet', f)), f);
  assert.equal(lireEtat(d).nom, 'Ma liste');
  appforge(d, ['etat', 'ecrire', 'type', 'web']);
  assert.match(appforge(d, ['etat', 'init']).out, /déjà un projet/);
  assert.equal(lireEtat(d).type, 'web');
  // Pas de projet dans un projet.
  mkdirSync(join(d, 'sous'));
  assert.notEqual(appforge(join(d, 'sous'), ['etat', 'init']).code, 0);
});

test('lire, ecrire, etape', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.reponses.pour_qui', 'Des', 'parents', 'pressés']);
  assert.equal(lireEtat(d).interview.reponses.pour_qui, 'Des parents pressés');
  appforge(d, ['etat', 'ecrire', 'plan.meilleur_modele_autorise', 'true']);
  assert.equal(lireEtat(d).plan.meilleur_modele_autorise, true);
  assert.match(appforge(d, ['etat', 'lire', 'interview.reponses.pour_qui']).out, /parents pressés/);
  assert.notEqual(appforge(d, ['etat', 'etape', 'nimporte']).code, 0);
  assert.equal(appforge(d, ['etat', 'etape', 'maquette']).code, 0);
  assert.equal(lireEtat(d).etape, 'maquette');
});

test('resume suit l\'avancement', () => {
  const d = projet();
  let r = appforge(d, ['etat', 'resume']).out;
  assert.match(r, /Étape : construction/);
  assert.match(r, /0 validée\(s\) sur 4/);
  assert.match(r, /construire la tranche T-01/);
  assert.ok(r.length < 2000);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  r = appforge(d, ['etat', 'resume']).out;
  assert.match(r, /en cours : T-01/);
  appforge(d, ['taches', 'echec', 'T-01', '--type', 'secret', '--raison', 'clé absente']);
  appendFileSync(join(d, 'projet', 'QUESTIONS.md'), '- **Q-01 — Couleur.** Bleu choisi.\n- **Q-02 — Ancien.** (réglé)\n');
  r = appforge(d, ['etat', 'resume']).out;
  assert.match(r, /bloquée\(s\) : T-01/);
  assert.match(r, /Blocages ouverts : 1/);
  assert.match(r, /Questions en attente de l'utilisateur : 1/);
});

test('modele copie un modèle une seule fois', () => {
  const d = projet({ plan: null });
  assert.match(appforge(d, ['etat', 'modele', 'BRIEF.md']).out, /Créé/);
  assert.match(appforge(d, ['etat', 'modele', 'BRIEF.md']).out, /Déjà présent/);
  assert.notEqual(appforge(d, ['etat', 'modele', '../../etc/passwd']).code, 0);
  assert.notEqual(appforge(d, ['etat', 'modele', 'inconnu.md']).code, 0);
});

test('init pose des autorisations minimales sans écraser des réglages existants', async () => {
  const { readFileSync, writeFileSync } = await import('node:fs');
  const d = dossierTemp();
  appforge(d, ['etat', 'init']);
  const r = JSON.parse(readFileSync(join(d, '.claude', 'settings.json'), 'utf8'));
  assert.deepEqual(r.permissions.allow, ['Bash(appforge *)', 'Edit(/projet/**)']);
  const d2 = dossierTemp();
  mkdirSync(join(d2, '.claude'));
  writeFileSync(join(d2, '.claude', 'settings.json'), '{"model":"x"}');
  appforge(d2, ['etat', 'init']);
  assert.equal(readFileSync(join(d2, '.claude', 'settings.json'), 'utf8'), '{"model":"x"}');
});
