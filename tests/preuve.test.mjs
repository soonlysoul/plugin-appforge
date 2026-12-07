// La commande de preuve de l'essai réel (tests/reel/preuve.mjs), vérifiée sur une trace fabriquée.
// Tranche P6 du chantier « passation ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, lancer, PLUGIN, projet } from './outils.mjs';
import { analyser, debutDeSession } from './reel/preuve.mjs';

const t = (s) => new Date(Date.parse('2026-12-06T10:00:00Z') + s * 1000).toISOString();
const outil = (cmd) => ({ type: 'assistant', isSidechain: false, timestamp: t(30), message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Bash', input: { command: cmd } }] } });
const reveil = { type: 'user', origin: { kind: 'task-notification' }, message: { role: 'user', content: '<task-notification>…</task-notification><system-reminder>État du projet appforge (nouvelle session) : une passation est en attente.</system-reminder>' } };
const humain = (texte) => ({ type: 'user', message: { role: 'user', content: texte } });
const clear = { type: 'user', message: { role: 'user', content: '<command-name>/clear</command-name>' } };
const resultat = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', content: 'ok' }] } };

/** Trace d'une passation par le lanceur, de la session A à la session B. */
const traceLanceur = (motif = 'construction') => [
  { quand: t(0), evenement: 'debut_session', session: 'A', source: 'startup', enregistrement: '/A.jsonl' },
  { quand: t(10), evenement: 'note', session: 'A', motif, mode: 'lanceur', jetons: 200000, etape: 'construction', fait: 'T-01 validée.', prochaine: 'construire T-02', question: null },
  { quand: t(11), evenement: 'relance', session: 'A' },
  { quand: t(12), evenement: 'lanceur_ferme', session: 'A' },
  { quand: t(13), evenement: 'fin_session', session: 'A', raison: 'other' },
  { quand: t(14), evenement: 'lanceur_ouvre', numero: 1 },
  { quand: t(15), evenement: 'debut_session', session: 'B', source: 'startup', enregistrement: '/B.jsonl' },
  { quand: t(16), evenement: 'reveil', session: 'B', source: 'startup', numero: 1 },
  { quand: t(30), evenement: 'reprise', session: 'B', session_avant: 'A', motif },
];

test('début de session : distingue le réveil, /clear, un message de la personne et la première commande', () => {
  const d = debutDeSession([reveil, outil('appforge passation reprendre'), resultat, humain('plus tard')]);
  assert.deepEqual([d.reveil, d.clear, d.messagesPersonne.length, d.premiereCommande], [true, false, 0, 'appforge passation reprendre']);
  const e = debutDeSession([clear, reveil, humain('vas-y continue'), outil('appforge etat resume')]);
  assert.deepEqual([e.clear, e.messagesPersonne, e.premiereCommande], [true, ['vas-y continue'], 'appforge etat resume']);
});

test('preuve : une passation par le lanceur, sans geste → prouvée', () => {
  const [p] = analyser(traceLanceur(), (f) => (f === '/B.jsonl' ? [reveil, outil('appforge passation reprendre'), resultat] : null));
  assert.equal(p.ok, true, p.problemes.join(' ; '));
  assert.equal(p.geste, 'aucun');
  assert.equal(p.fermeeParLanceur, true);
  assert.equal(p.note.fait, 'T-01 validée.');
});

test('preuve : refusée si la personne a écrit, si la première commande est autre, si la session est la même, si la note vient après la fin', () => {
  const lire = (lignes) => () => lignes;
  assert.match(analyser(traceLanceur(), lire([reveil, humain('continue'), outil('appforge passation reprendre')]))[0].problemes.join(), /la personne a écrit/);
  assert.match(analyser(traceLanceur(), lire([reveil, outil('appforge etat resume')]))[0].problemes.join(), /première commande/);
  assert.match(analyser(traceLanceur(), lire([outil('appforge passation reprendre')]))[0].problemes.join(), /pas été réveillée/);
  const meme = traceLanceur().map((e) => (e.evenement === 'reprise' ? { ...e, session: 'A' } : e));
  assert.match(analyser(meme, lire([reveil, outil('appforge passation reprendre')]))[0].problemes.join(), /même session/);
  const tard = traceLanceur().map((e) => (e.evenement === 'fin_session' ? { ...e, quand: t(5) } : e));
  assert.match(analyser(tard, lire([reveil, outil('appforge passation reprendre')]))[0].problemes.join(), /après la fin/);
  const jamais = traceLanceur().filter((e) => e.evenement !== 'reprise');
  assert.match(analyser(jamais, lire([]))[0].problemes.join(), /pas été reprise/);
});

test('preuve : une passation par /clear est prouvée, mais le geste est compté', () => {
  const trace = traceLanceur('etape').filter((e) => !e.evenement.startsWith('lanceur') && e.evenement !== 'relance').map((e) => (e.evenement === 'fin_session' ? { ...e, raison: 'clear' } : e));
  const [p] = analyser(trace, () => [clear, reveil, outil('appforge passation reprendre')]);
  assert.equal(p.ok, true, p.problemes.join(' ; '));
  assert.equal(p.geste, '/clear');
});

test('preuve : la commande échoue sans trace, et réussit sur un projet où la trace et les enregistrements sont complets', () => {
  const script = join(PLUGIN, 'tests', 'reel', 'preuve.mjs');
  assert.equal(lancer(dossierTemp(), process.execPath, [script, dossierTemp()]).code, 1);
  const d = projet();
  const enr = dossierTemp();
  const ecrire = (nom, lignes) => {
    writeFileSync(join(enr, nom), lignes.map((l) => JSON.stringify(l)).join('\n') + '\n');
    return join(enr, nom);
  };
  const b = ecrire('B.jsonl', [reveil, outil('appforge passation reprendre'), resultat]);
  const c = ecrire('C.jsonl', [reveil, outil('appforge passation reprendre')]);
  const trace = [
    ...traceLanceur('etape').map((e) => (e.session === 'B' && e.evenement === 'debut_session' ? { ...e, enregistrement: b } : e)),
    ...traceLanceur('construction').map((e) => ({ ...e, quand: new Date(Date.parse(e.quand) + 3600_000).toISOString(), session: e.session === 'A' ? 'B' : e.session === 'B' ? 'C' : e.session, ...(e.session_avant ? { session_avant: 'B' } : {}), ...(e.enregistrement ? { enregistrement: e.session === 'B' ? c : b } : {}) })),
  ];
  mkdirSync(join(d, 'projet', 'journal'), { recursive: true });
  writeFileSync(join(d, 'projet', 'journal', 'passations.jsonl'), trace.map((e) => JSON.stringify(e)).join('\n') + '\n');
  const r = lancer(d, process.execPath, [script, d, '--sans-geste']);
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /2 passation\(s\), 2 prouvée\(s\) — 1 à un changement d'étape, 1 en pleine construction ; 2 sans aucun geste/);
  assert.match(r.out, /Preuve complète/);
  // Une seule sorte de passation ne suffit pas.
  assert.equal(lancer(d, process.execPath, [script, d, '--construction', '2']).code, 1);
});

test('la trace porte ce dont la preuve a besoin : le chemin de l\'enregistrement au démarrage, le contenu de la note', () => {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  const env = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', CLAUDE_CODE_ENTRYPOINT: 'cli' };
  appforge(d, ['passation', 'accord', 'oui'], { env });
  const conv = join(dossierTemp(), 'c.jsonl');
  writeFileSync(conv, JSON.stringify({ type: 'assistant', isSidechain: false, message: { usage: { input_tokens: 90_000, output_tokens: 10 } } }) + '\n');
  lancer(d, process.execPath, [join(PLUGIN, 'scripts', 'hooks', 'session-start.mjs')], { input: JSON.stringify({ cwd: d, source: 'startup', session_id: 'session-a', transcript_path: conv }), env: { ...env, CLAUDE_PROJECT_DIR: d } });
  appforge(d, ['passation', 'point', '--motif', 'etape', '--fait', 'Interview validée.', '--question', 'Quel nom ?'], { env });
  const trace = readFileSync(join(d, 'projet', 'journal', 'passations.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(trace.find((e) => e.evenement === 'debut_session').enregistrement, conv);
  const n = trace.find((e) => e.evenement === 'note');
  assert.equal(n.fait, 'Interview validée.');
  assert.equal(n.question, 'Quel nom ?');
  assert.match(n.prochaine, /maquette/);
});

// Vu au grand essai (6 décembre 2026) : la session neuve vérifie d'abord, en lecture seule, que la règle et la
// note existent dans les fichiers, puis lance la reprise. C'est admis, et montré. Une écriture ne l'est pas.
test('preuve : des vérifications en lecture seule avant la reprise sont admises et montrées ; toute autre action ne l\'est pas', () => {
  const lecture = [reveil, outil('pwd && ls -la && ls -la projet projet/journal 2>/dev/null'), resultat, outil('for f in AGENTS.md projet/etat.json; do echo "=== $f ==="; cat "$f"; echo; done 2>&1 | head -200'), resultat, outil('appforge passation reprendre'), resultat];
  const [p] = analyser(traceLanceur(), () => lecture);
  assert.equal(p.ok, true, p.problemes.join(' ; '));
  assert.equal(p.debut.avant.length, 2);
  assert.equal(p.debut.premiereCommande, 'pwd && ls -la && ls -la projet projet/journal 2>/dev/null');
  for (const commande of ['git commit -am x', 'appforge etat etape plan', 'echo x > projet/etat.json', 'cat AGENTS.md; npm install', 'node -e "1"']) {
    const [q] = analyser(traceLanceur(), () => [reveil, outil(commande), resultat, outil('appforge passation reprendre')]);
    assert.match(q.problemes.join(), /autre chose que lire/, commande);
  }
});

test('preuve : une longue attente entre la réouverture par le lanceur et le démarrage de la session est comptée comme un geste', () => {
  const tard = { debut_session: 160, reveil: 161, reprise: 180 };
  const trace = traceLanceur().map((e) => (e.session === 'B' && tard[e.evenement] ? { ...e, quand: t(tard[e.evenement]) } : e));
  const [p] = analyser(trace, () => [reveil, outil('appforge passation reprendre')]);
  assert.equal(p.ok, true, p.problemes.join(' ; '));
  assert.match(p.geste, /confiance/);
  assert.equal(analyser(traceLanceur(), () => [reveil, outil('appforge passation reprendre')])[0].geste, 'aucun');
});

test('preuve : la commande accepte aussi le fichier de trace lui-même (trace gardée à part d\'un essai)', () => {
  const script = join(PLUGIN, 'tests', 'reel', 'preuve.mjs');
  const rep = dossierTemp();
  const b = join(rep, 'B.jsonl');
  writeFileSync(b, [reveil, outil('appforge passation lire'), resultat, outil('appforge passation reprendre'), resultat].map((l) => JSON.stringify(l)).join('\n') + '\n');
  const fichier = join(rep, 'essai.trace.jsonl');
  writeFileSync(fichier, traceLanceur('etape').map((e) => JSON.stringify(e.enregistrement && e.session === 'B' ? { ...e, enregistrement: b } : e)).join('\n') + '\n');
  const r = lancer(rep, process.execPath, [script, fichier, '--construction', '0']);
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /1 passation\(s\), 1 prouvée\(s\)/);
});

// Vu en vrai le 7 décembre 2026 : une session neuve a lu la règle du projet avec « sed -n '/Passation/,/^## /p' »,
// et la preuve l'a comptée à tort comme autre chose qu'une lecture.
test('preuve : « sed -n … p » sans option d\'écriture est une lecture ; tout autre sed ne l\'est pas', async () => {
  const { lectureSeule } = await import('./reel/preuve.mjs');
  assert.equal(lectureSeule("pwd; ls; echo ---; cat AGENTS.md 2>/dev/null | sed -n '/Passation/,/^## /p' | head -60"), true);
  assert.equal(lectureSeule("sed -n '1,80p' projet/PROGRESSION.md"), true);
  assert.equal(lectureSeule("sed -n '/x/p' AGENTS.md"), true);
  assert.equal(lectureSeule("sed -i 's/a/b/' AGENTS.md"), false);
  assert.equal(lectureSeule("sed -n -i '1p' AGENTS.md"), false);
  assert.equal(lectureSeule("sed -n '/x/w sortie.txt' AGENTS.md"), false);
  assert.equal(lectureSeule("sed 's/a/b/' AGENTS.md"), false);
});

test('preuve : une note écrite par le pilote n\'a pas d\'ancienne session, et le compte rendu le dit', async () => {
  const { compteRendu } = await import('./reel/preuve.mjs');
  const trace = [
    { quand: t(10), evenement: 'note', session: null, motif: 'jalon', mode: 'clear', jetons: null, etape: 'construction', fait: 'Le pilote automatique a construit toutes les tranches de l\'étape 1.', prochaine: 'présenter l\'étape 1', question: 'Le verdict de la personne sur l\'étape 1' },
    { quand: t(14), evenement: 'lanceur_ouvre', numero: 0 },
    { quand: t(15), evenement: 'debut_session', session: 'B', source: 'startup', enregistrement: '/B.jsonl' },
    { quand: t(16), evenement: 'reveil', session: 'B', source: 'startup', numero: 1 },
    { quand: t(30), evenement: 'reprise', session: 'B', session_avant: null, motif: 'jalon' },
  ];
  const lignes = [reveil, outil("cat AGENTS.md 2>/dev/null | sed -n '/Passation/,/^## /p' | head -60"), resultat, outil('appforge passation reprendre'), resultat];
  const [p] = analyser(trace, () => lignes);
  assert.equal(p.ok, true, p.problemes.join(' ; '));
  const texte = compteRendu([p]);
  assert.match(texte, /note écrite hors d'une conversation/);
  assert.doesNotMatch(texte, /non tracée/);
  assert.doesNotMatch(texte, /par la session \?/);
});
