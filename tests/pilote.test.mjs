import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, lancer, lireEtat, lireTaches, PLUGIN, projet } from './outils.mjs';
import { analyser, heureDeReprise } from '../scripts/limite.mjs';
import { envoyer, lireConfig } from '../scripts/telegram.mjs';

const L = (...objets) => objets.map((o) => JSON.stringify(o)).join('\n');
const midi = new Date('2026-12-03T12:00:00Z'); // un jeudi

// ---------- limite ----------
test('limite : heure de reprise lue dans les textes connus', () => {
  assert.equal(heureDeReprise("You've hit your session limit · resets 3:45pm", midi, 'UTC').toISOString(), '2026-12-03T15:45:00.000Z');
  assert.equal(heureDeReprise("You've hit your 5-hour limit · resets 11am", midi, 'UTC').toISOString(), '2026-12-04T11:00:00.000Z');
  assert.equal(heureDeReprise("You've hit your weekly limit · resets Mon 12:00am", midi, 'UTC').toISOString(), '2026-12-07T00:00:00.000Z');
  assert.equal(heureDeReprise('resets 5am (Asia/Tokyo)', midi, 'UTC').toISOString(), '2026-12-03T20:00:00.000Z');
  assert.equal(heureDeReprise('Usage limit reached · limit resets 12pm', midi, 'UTC').toISOString(), '2026-12-04T12:00:00.000Z');
  assert.equal(heureDeReprise('API Error: Rate limit reached', midi, 'UTC'), null);
});

test('limite : événement « rejected » avec resetsAt (signal le plus fiable)', () => {
  const quand = Math.floor(midi.getTime() / 1000) + 3600;
  const a = analyser(L({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed_warning', utilization: 0.9 } }, { type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: quand, rateLimitType: 'five_hour' } }, { type: 'result', subtype: 'success', is_error: true, api_error_status: 429, result: "You've hit your 5-hour limit · resets 1pm", session_id: 'abc' }), midi, 'UTC');
  assert.equal(a.limite, true);
  assert.equal(a.source, 'evenement');
  assert.equal(a.type, 'five_hour');
  assert.equal(a.attente_s, 3600 + 120);
  assert.equal(a.session_id, 'abc');
});

test('limite : code 429 seul, texte seul, heure illisible → attente prudente de 30 min', () => {
  const a = analyser(L({ type: 'result', subtype: 'success', is_error: true, api_error_status: 429, result: 'API Error: Rate limit reached' }), midi, 'UTC');
  assert.deepEqual([a.limite, a.source, a.attente_s, a.heure_illisible], [true, 'code 429', 1800, true]);
  const b = analyser(L({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your weekly limit · resets Mon 12:00am" }), midi, 'UTC');
  assert.deepEqual([b.limite, b.source], [true, 'texte']);
  assert.equal(b.reprise, '2026-12-07T00:00:00.000Z');
  const c = analyser("You've hit your session limit · resets 3:45pm\n", midi, 'UTC'); // sortie texte brute
  assert.equal(c.limite, true);
  assert.equal(c.attente_s, 3 * 3600 + 45 * 60 + 120);
});

test('limite : pas de faux positif', () => {
  // un avertissement à 85 % ou un « rejected » suivi d'une session réussie ne sont pas une limite
  const a = analyser(L({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed_warning' } }, { type: 'result', subtype: 'success', is_error: false, result: 'T-03 validée. Le texte parlait de « usage limit reached » dans un fichier lu.' }), midi);
  assert.equal(a.limite, false);
  assert.equal(a.erreur, null);
  // une ligne abîmée au milieu ne casse pas l'analyse
  const b = analyser('{"type":"assi{"type":"rate_limit_event"\n' + L({ type: 'result', subtype: 'error_max_turns', errors: ['trop de tours'] }), midi);
  assert.equal(b.limite, false);
  assert.match(b.erreur, /trop de tours/);
  assert.equal(analyser('', midi).termine, false);
});

test('limite : crédits payants détectés', () => {
  const a = analyser(L({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed', isUsingOverage: true } }, { type: 'result', subtype: 'success', is_error: false, result: 'ok' }), midi);
  assert.equal(a.credits, true);
  const b = analyser(L({ type: 'result', subtype: 'success', is_error: true, result: "You've hit your monthly spend limit · raise it at https://claude.ai/settings/usage" }), midi);
  assert.equal(b.credits, true);
});

// ---------- telegram ----------
test('telegram : sans configuration, rien n\'est envoyé et rien n\'échoue', async () => {
  assert.equal(lireConfig(join(dossierTemp(), 'absent.env')), null);
  assert.deepEqual(await envoyer('bonjour', null), { envoye: false, raison: 'non configuré' });
  const r = appforge(dossierTemp(), ['telegram', 'bonjour'], { env: { APPFORGE_TELEGRAM_ENV: '/nulle/part' } });
  assert.equal(r.code, 0);
  assert.equal(r.out + r.err, '');
});

test('telegram : message envoyé à un faux serveur, clé lue dans le fichier', async () => {
  const recus = [];
  const serveur = createServer((q, r) => {
    let corps = '';
    q.on('data', (d) => (corps += d));
    q.on('end', () => {
      recus.push({ url: q.url, corps: JSON.parse(corps) });
      r.writeHead(q.url.includes('MAUVAIS') ? 401 : 200).end('{}');
    });
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  process.env.APPFORGE_TELEGRAM_API = `http://127.0.0.1:${serveur.address().port}`;
  const f = join(dossierTemp(), 'telegram.env');
  writeFileSync(f, '# ma clé\nTELEGRAM_BOT_TOKEN="123:ABC"\nexport TELEGRAM_CHAT_ID=42\n');
  const config = lireConfig(f);
  assert.deepEqual(config, { jeton: '123:ABC', destinataire: '42' });
  assert.deepEqual(await envoyer('T-01 validée', config), { envoye: true });
  assert.equal(recus[0].url, '/bot123:ABC/sendMessage');
  assert.deepEqual([recus[0].corps.chat_id, recus[0].corps.text], ['42', 'T-01 validée']);
  const refus = await envoyer('x', { jeton: 'MAUVAIS', destinataire: '1' });
  assert.match(refus.raison, /401/);
  await new Promise((ok) => serveur.close(ok));
  delete process.env.APPFORGE_TELEGRAM_API;
});

// ---------- pilote ----------
const FAUX = join(PLUGIN, 'tests', 'faux-claude.mjs');
const envPilote = { APPFORGE_CLAUDE: FAUX, APPFORGE_FACTEUR_ATTENTE: '0.005', APPFORGE_PAS_ATTENTE_S: '0.1', APPFORGE_PAUSE_ERREUR_S: '0', APPFORGE_TELEGRAM_ENV: '/nulle/part', ANTHROPIC_API_KEY: 'sk-secret', ANTHROPIC_AUTH_TOKEN: 'jeton' };
const appels = (d) => readFileSync(join(d, 'faux-claude.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const journalPilote = (d) => readFileSync(join(d, 'projet', 'journal', 'pilote.log'), 'utf8');

test('pilote : limite simulée → attend puis reprend ; s\'arrête à l\'étape à essayer ; clés API retirées', () => {
  const d = projet();
  writeFileSync(join(d, 'faux-claude.json'), JSON.stringify({ limite_au: [1], echec_au: [3] }));
  const r = appforge(d, ['pilote', 'boucle'], { env: envPilote });
  assert.equal(r.code, 0, r.err);
  const t = lireTaches(d);
  assert.deepEqual(t.tranches.map((x) => x.statut), ['validee', 'validee', 'validee', 'a_faire']);
  const a = appels(d);
  assert.equal(a.length, 5); // limite, T-01, T-02 raté, T-02, T-03
  assert.ok(a.every((x) => x.cle === null && x.jeton === null), 'les clés API doivent être retirées');
  assert.ok(a[0].args.includes('stream-json') && a[0].args.includes('--settings'));
  const apres = (x, o) => x.args[x.args.indexOf(o) + 1];
  assert.equal(apres(a[1], '--effort'), 'medium');
  assert.deepEqual([apres(a[3], '--model'), apres(a[3], '--effort')], ['opus', 'high'], 'moyens montés au deuxième essai');
  const j = journalPilote(d);
  assert.match(j, /Limite d'usage atteinte/);
  assert.match(j, /Fin de l'attente : reprise/);
  assert.match(j, /✔ T-03/);
  assert.match(j, /étape 1 prête à essayer/);
  const e = lireEtat(d);
  assert.equal(e.pilote.actif, false);
  assert.equal(e.pilote.sessions, 4); // la session coupée par la limite ne compte pas
  assert.match(appforge(d, ['pilote', 'etat']).out, /à l'arrêt : étape 1 prête/);
  assert.match(appforge(d, ['etat', 'resume']).out, /Pilote automatique arrêté/);
});

test('pilote : s\'arrête après 3 sessions sans progrès, et au maximum de sessions', () => {
  const d = projet();
  writeFileSync(join(d, 'faux-claude.json'), JSON.stringify({ toujours_rien: true }));
  appforge(d, ['pilote', 'boucle'], { env: envPilote });
  assert.equal(appels(d).length, 3);
  assert.match(lireEtat(d).pilote.arret, /3 sessions de suite sans progrès/);
  // un essai raté est un progrès (la tranche a avancé d'un essai), pas une session perdue
  const d3 = projet();
  writeFileSync(join(d3, 'faux-claude.json'), JSON.stringify({ echec_au: [1, 2, 3] }));
  appforge(d3, ['pilote', 'boucle'], { env: envPilote });
  assert.doesNotMatch(journalPilote(d3), /sans progrès/);
  assert.equal(lireTaches(d3).tranches[0].statut, 'bloquee');
  assert.ok(appels(d3)[0].args.join(' ').includes('AU PREMIER PLAN'));
  const d2 = projet();
  appforge(d2, ['pilote', 'boucle', '--sessions', '2'], { env: envPilote });
  assert.equal(appels(d2).length, 2);
  assert.match(lireEtat(d2).pilote.arret, /maximum de 2 sessions/);
});

test('pilote : demarrer refuse sans plan verrouillé ; arreter et etat sans pilote', () => {
  const d = projet({ verrouiller: false });
  const r = appforge(d, ['pilote', 'demarrer'], { env: envPilote });
  assert.equal(r.code, 1);
  assert.match(r.err, /verrouillé/);
  assert.match(appforge(d, ['pilote', 'arreter']).out, /Aucun pilote/);
  assert.match(appforge(d, ['pilote', 'journal']).out, /Pas encore de journal|^$/);
});

test('pilote : démarrage en arrière-plan puis arrêt demandé', async () => {
  const d = projet();
  writeFileSync(join(d, 'faux-claude.json'), JSON.stringify({ limite_au: [1] }));
  const r = appforge(d, ['pilote', 'demarrer'], { env: { ...envPilote, APPFORGE_FACTEUR_ATTENTE: '1' } }); // attend « pour de vrai »
  assert.match(r.out, /démarré en arrière-plan/);
  for (let i = 0; i < 100 && !/Limite/.test(appforge(d, ['pilote', 'journal']).out); i++) await new Promise((x) => setTimeout(x, 100));
  assert.match(appforge(d, ['pilote', 'etat']).out, /en marche.*en attente de la fin de la limite/);
  assert.match(appforge(d, ['pilote', 'demarrer'], { env: envPilote }).err, /déjà/);
  appforge(d, ['pilote', 'arreter']);
  for (let i = 0; i < 100 && lireEtat(d).pilote.actif; i++) await new Promise((x) => setTimeout(x, 100));
  assert.equal(lireEtat(d).pilote.arret, 'arrêt demandé');
  assert.match(appforge(d, ['pilote', 'etat']).out, /à l'arrêt/);
});

// ---------- StopFailure ----------
test('StopFailure : l\'erreur est notée, la boucle interactive coupée', () => {
  const d = projet();
  appforge(d, ['etat', 'boucle', 'demarrer', '--session', 'abc']);
  const r = lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'stop-failure.mjs')], { input: JSON.stringify({ cwd: d, hook_event_name: 'StopFailure', error: 'rate_limit', last_assistant_message: "You've hit your session limit · resets 3:45pm" }) });
  assert.equal(r.code, 0);
  assert.equal(r.out, '');
  const e = lireEtat(d);
  assert.equal(e.derniere_erreur.type, 'rate_limit');
  assert.ok(e.derniere_erreur.reprise_possible);
  assert.equal(e.boucle.active, false);
  assert.match(appforge(d, ['etat', 'resume']).out, /Dernier arrêt sur erreur : limite d'usage/);
});
