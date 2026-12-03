import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { appforge, dossierTemp, lancer, PLUGIN, projet } from './outils.mjs';

const hook = (nom, cwd, entree) => lancer(cwd, process.execPath, [join(PLUGIN, 'scripts', 'hooks', nom)], { input: JSON.stringify({ cwd, ...entree }), env: { CLAUDE_PROJECT_DIR: cwd } });

test('hooks.json est un JSON valide avec l\'enveloppe « hooks »', () => {
  const h = JSON.parse(readFileSync(join(PLUGIN, 'hooks', 'hooks.json'), 'utf8'));
  assert.ok(h.hooks.SessionStart && h.hooks.PreCompact);
  for (const groupes of Object.values(h.hooks)) for (const g of groupes) for (const x of g.hooks) assert.ok(Array.isArray(x.args), 'forme exec attendue (args)');
});

test('hors projet appforge : les hooks ne produisent rien', () => {
  const d = dossierTemp();
  for (const nom of ['session-start.mjs', 'pre-compact.mjs']) {
    const r = hook(nom, d, { hook_event_name: 'x', source: 'startup' });
    assert.equal(r.code, 0);
    assert.equal(r.out, '');
    assert.equal(r.err, '');
  }
});

test('SessionStart : résumé factuel de l\'état', () => {
  const d = projet();
  const r = hook('session-start.mjs', d, { hook_event_name: 'SessionStart', source: 'compact' });
  assert.equal(r.code, 0);
  assert.match(r.out, /État du projet appforge \(conversation résumée\)/);
  assert.match(r.out, /Prochaine action : construire la tranche T-01/);
  assert.ok(r.out.length < 2100);
});

test('SessionStart : fonctionne aussi depuis un sous-dossier, et survit à un état illisible', () => {
  const d = projet();
  const r = lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'session-start.mjs')], { input: JSON.stringify({ cwd: join(d, 'projet'), source: 'startup' }) });
  assert.match(r.out, /Projet appforge « Essai »/);
  const casse = projet();
  lancer(casse, 'sh', ['-c', 'echo "{ pas du json" > projet/etat.json']);
  const r2 = hook('session-start.mjs', casse, { source: 'startup' });
  assert.equal(r2.code, 0);
  assert.equal(r2.out, '');
});

test('PreCompact : point de sauvegarde et consignes pour le résumé', () => {
  const d = projet();
  appforge(d, ['taches', 'demarrer', 'T-01']);
  const r = hook('pre-compact.mjs', d, { hook_event_name: 'PreCompact', trigger: 'auto' });
  assert.equal(r.code, 0);
  assert.match(r.out, /tranche en cours T-01/);
  assert.match(readFileSync(join(d, 'projet', 'PROGRESSION.md'), 'utf8'), /Point de sauvegarde avant résumé de la conversation : tranche T-01 en cours/);
});

test('SessionStart : ajoute bin/ au PATH du terminal, même hors projet, sans rien afficher', () => {
  const d = dossierTemp();
  const f = join(d, 'env.sh');
  const r = lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'session-start.mjs')], { input: JSON.stringify({ cwd: d, source: 'startup' }), env: { CLAUDE_ENV_FILE: f } });
  assert.equal(r.out + r.err, '');
  const v = lancer(d, 'bash', ['-c', `PATH=${dirname(process.execPath)}:/usr/bin:/bin; . ${f}; . ${f}; echo "$PATH"; appforge racine`]);
  assert.equal(v.code, 0, v.err);
  assert.equal(v.out.split('\n')[0].split(join(PLUGIN, 'bin')).length, 2, 'ajouté une seule fois');
});
