import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, projet } from './outils.mjs';

test('verifier-env : liste ce qui est présent et absent, sans rien modifier', () => {
  const d = dossierTemp();
  const r = appforge(d, ['verifier-env', '--mobile']);
  assert.match(r.out, /\[OK\]\s+Node\.js/);
  assert.match(r.out, /== Sécurité \(bac à sable\) ==/);
  assert.match(r.out, /== Bilan ==/);
  assert.equal(r.code, 0);
});

test('verifier-env : signale une clé API présente (risque de facturation)', () => {
  const r = appforge(dossierTemp(), ['verifier-env'], { env: { ANTHROPIC_API_KEY: 'cle-de-test' } });
  assert.match(r.out, /\[ATTENTION\]\s+Clé API Anthropic/);
  assert.doesNotMatch(r.out, /cle-de-test/);
});

test('serveur : hors projet, refus', () => {
  assert.notEqual(appforge(dossierTemp(), ['serveur', 'demarrer']).code, 0);
});

test('serveur maquette : démarre sur un port libre, répond, refuse de sortir du dossier, s\'arrête', async () => {
  const d = projet({ plan: null });
  mkdirSync(join(d, 'projet', 'maquette'));
  writeFileSync(join(d, 'projet', 'maquette', 'index.html'), '<h1>Maquette</h1>');
  writeFileSync(join(d, 'secret.txt'), 'hors maquette');
  const r = appforge(d, ['serveur', 'demarrer', '--maquette']);
  assert.equal(r.code, 0, r.err);
  try {
    const url = appforge(d, ['serveur', 'url', '--nom', 'maquette']).out.trim();
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    assert.match(await (await fetch(url)).text(), /Maquette/);
    // Tentative de sortie du dossier : jamais le contenu du fichier extérieur.
    const fuite = await fetch(url + '%2e%2e/%2e%2e/secret.txt');
    assert.ok([403, 404].includes(fuite.status));
    assert.doesNotMatch(await fuite.text(), /hors maquette/);
    assert.equal((await fetch(url + 'absent.html')).status, 404);
    assert.match(appforge(d, ['serveur', 'demarrer', '--maquette']).out, /déjà démarré/);
    assert.equal(appforge(d, ['serveur', 'etat', '--nom', 'maquette']).code, 0);
  } finally {
    assert.match(appforge(d, ['serveur', 'arreter', '--tous']).out, /arrêté/);
  }
  assert.equal(appforge(d, ['serveur', 'etat', '--nom', 'maquette']).code, 3);
  assert.equal(existsSync(join(d, 'projet', 'journal', 'serveur-maquette.pid')), false);
});

test('serveur : une commande qui échoue est signalée avec la fin du journal', () => {
  const d = projet({ plan: null });
  const r = appforge(d, ['serveur', 'demarrer', '--commande', 'echo boum; exit 3']);
  assert.equal(r.code, 1);
  assert.match(r.err, /s'est arrêté au démarrage/);
  assert.match(r.err, /boum/);
});
