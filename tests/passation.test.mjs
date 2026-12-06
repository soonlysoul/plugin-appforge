// La passation : repartir d'une mémoire neuve aux bons moments, sans rien perdre.
// Ces tests couvrent la note de passation et la décision (tranche P1 du chantier « passation »).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appforge, dossierTemp, ecrireRapport, lireEtat, planSimple, projet } from './outils.mjs';
import { decider, mesurerTexte, signature, SEUILS, MAX_REVEILS } from '../scripts/lib/passation.mjs';

// Environnement maîtrisé : les tests tournent parfois depuis une session Claude Code, dont les
// variables ne doivent pas fuir dans les commandes essayées.
const ENV = { CLAUDE_CODE_SESSION_ID: 'session-a', APPFORGE_ATELIER: '', APPFORGE_PILOTE: '', APPFORGE_TRANSCRIPT: '' };
const pass = (d, args, env = {}) => appforge(d, ['passation', ...args], { env: { ...ENV, ...env } });

/** Faux enregistrement de conversation : la dernière réponse principale pèse `jetons`. */
function conversation(jetons) {
  const u = (n, extra = {}) => ({ type: 'assistant', isSidechain: false, message: { role: 'assistant', usage: { input_tokens: 3, cache_read_input_tokens: n - 103, cache_creation_input_tokens: 60, output_tokens: 40 } }, ...extra });
  const lignes = [
    { type: 'user', isSidechain: false, message: { role: 'user', content: 'bonjour' } },
    u(1500),
    u(jetons),
    // La réponse d'un sous-agent ne compte pas : ce n'est pas la conversation principale.
    u(999_999, { isSidechain: true }),
    { type: 'last-prompt', lastPrompt: 'x' },
  ];
  const f = join(dossierTemp('appforge-conv-'), 'conversation.jsonl');
  writeFileSync(f, lignes.map((l) => JSON.stringify(l)).join('\n') + '\npas du json\n');
  return f;
}

/** Projet dont l'interview vient d'être validée (étape « maquette »), accord déjà donné. */
function apresInterview({ accord = 'oui' } = {}) {
  const d = projet({ plan: null });
  appforge(d, ['etat', 'ecrire', 'interview.termine', 'true']);
  appforge(d, ['etat', 'etape', 'maquette']);
  if (accord) assert.equal(pass(d, ['accord', accord]).code, 0);
  return d;
}

/** Projet en construction, T-01 validée (on est entre deux tranches), accord donné. */
function entreDeuxTranches() {
  const d = projet();
  assert.equal(pass(d, ['accord', 'oui']).code, 0);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  ecrireRapport(d, 'T-01');
  const v = appforge(d, ['taches', 'valider', 'T-01']);
  assert.equal(v.code, 0, v.out + v.err);
  return d;
}

const etatPassation = (d) => lireEtat(d).passation || {};
const trace = (d) => {
  const f = join(d, 'projet', 'journal', 'passations.jsonl');
  return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
};

// ---------- Mesure de la conversation ----------

test('mesure : la taille est celle de la dernière réponse principale, sous-agents et lignes illisibles ignorés', () => {
  assert.equal(mesurerTexte(readFileSync(conversation(80_000), 'utf8')), 80_000);
  assert.equal(mesurerTexte(''), null);
  assert.equal(mesurerTexte('{"type":"user"}\n'), null);
});

test('mesure : « appforge passation mesure » lit l\'enregistrement désigné, et dit quand il n\'y en a pas', () => {
  const d = apresInterview();
  assert.match(pass(d, ['mesure'], { APPFORGE_TRANSCRIPT: conversation(42_000) }).out, /42[\s .]?000/);
  const sans = pass(d, ['mesure']);
  assert.equal(sans.code, 0);
  assert.match(sans.out, /indisponible/);
});

// ---------- Décision (fonction pure) ----------

const base = () => ({ etat: { etape: 'maquette', passation: { accord: true } }, taches: { verrouille: false, tranches: [], jalons: [] }, atelier: false, pilote: false });

test('décision : seuils de départ', () => {
  assert.equal(SEUILS.etape, 60_000);
  assert.equal(SEUILS.construction, 150_000);
  assert.equal(MAX_REVEILS, 3);
});

test('décision : au changement d\'étape, légère → on enchaîne ; lourde → passation', () => {
  assert.equal(decider({ ...base(), motif: 'etape', jetons: 59_999 }).action, 'enchainer');
  const sans = decider({ ...base(), motif: 'etape', jetons: 60_000 });
  assert.equal(sans.action, 'passation');
  assert.equal(sans.mode, 'clear');
  const avec = decider({ ...base(), motif: 'etape', jetons: 60_000, atelier: true });
  assert.equal(avec.action, 'passation');
  assert.equal(avec.mode, 'lanceur');
});

test('décision : taille inconnue → jamais de passation à l\'aveugle', () => {
  assert.equal(decider({ ...base(), motif: 'etape', jetons: null }).action, 'enchainer');
  assert.equal(decider({ ...base(), motif: 'construction', jetons: null, atelier: true }).action, 'continuer');
});

test('décision : en construction, seuil plus haut, et jamais d\'arrêt sans lanceur', () => {
  assert.equal(decider({ ...base(), motif: 'construction', jetons: 149_999, atelier: true }).action, 'continuer');
  assert.equal(decider({ ...base(), motif: 'construction', jetons: 150_000, atelier: true }).action, 'passation');
  assert.equal(decider({ ...base(), motif: 'construction', jetons: 400_000, atelier: false }).action, 'continuer');
});

test('décision : jamais au milieu d\'une tranche', () => {
  const b = base();
  b.taches = { verrouille: true, jalons: [{ n: 1, nom: 'A' }], tranches: [{ id: 'T-01', titre: 'x', statut: 'en_cours', jalon: 1 }] };
  for (const motif of ['etape', 'construction', 'jalon', 'verdict', 'modification']) {
    const r = decider({ ...b, motif, jetons: 500_000, atelier: true });
    assert.equal(r.action, 'refus', motif);
    assert.match(r.raison, /T-01/);
  }
});

test('décision : session du pilote → rien à faire', () => {
  assert.equal(decider({ ...base(), motif: 'construction', jetons: 500_000, atelier: true, pilote: true }).action, 'pilote');
});

test('décision : accord jamais demandé → on le demande, sauf quand cela arrêterait une construction', () => {
  const b = base();
  b.etat.passation = {};
  assert.equal(decider({ ...b, motif: 'etape', jetons: 500_000 }).action, 'accord');
  assert.equal(decider({ ...b, motif: 'verdict', jetons: 500_000 }).action, 'accord');
  assert.equal(decider({ ...b, motif: 'modification', jetons: 500_000 }).action, 'accord');
  assert.equal(decider({ ...b, motif: 'construction', jetons: 500_000, atelier: true }).action, 'continuer');
  assert.equal(decider({ ...b, motif: 'jalon', jetons: 500_000, atelier: true }).action, 'enchainer');
});

test('décision : accord refusé → comme avant (on propose la suite, on ne l\'enchaîne pas)', () => {
  const b = base();
  b.etat.passation = { accord: false };
  assert.equal(decider({ ...b, motif: 'etape', jetons: 500_000, atelier: true }).action, 'proposer');
  assert.equal(decider({ ...b, motif: 'construction', jetons: 500_000, atelier: true }).action, 'continuer');
});

test('décision : pas de nouvelle passation sans progrès depuis la précédente', () => {
  const b = base();
  b.etat.passation.note = { statut: 'reprise', signature: signature(b.etat, b.taches) };
  assert.equal(decider({ ...b, motif: 'etape', jetons: 500_000, atelier: true }).action, 'enchainer');
  b.etat.etape = 'plan'; // l'étape a changé : il y a eu un progrès
  assert.equal(decider({ ...b, motif: 'etape', jetons: 500_000, atelier: true }).action, 'passation');
});

test('décision : seuils réglables par projet ; motif inconnu refusé', () => {
  const b = base();
  b.etat.passation.seuils = { etape: 1000 };
  assert.equal(decider({ ...b, motif: 'etape', jetons: 1200 }).action, 'passation');
  assert.equal(decider({ ...b, motif: 'construction', jetons: 1200, atelier: true }).action, 'continuer');
  assert.throws(() => decider({ ...b, motif: 'nimporte', jetons: 1 }), /motif/i);
});

test('signature : change quand une tranche avance ou que l\'étape change', () => {
  const taches = { verrouille: true, jalons: [{ n: 1, nom: 'A', statut: 'a_faire' }], tranches: [{ id: 'T-01', statut: 'a_faire', essais: 0 }] };
  const a = signature({ etape: 'construction' }, taches);
  assert.equal(a, signature({ etape: 'construction' }, structuredClone(taches)));
  assert.notEqual(a, signature({ etape: 'jalon' }, taches));
  const t2 = structuredClone(taches);
  t2.tranches[0].statut = 'validee';
  assert.notEqual(a, signature({ etape: 'construction' }, t2));
});

// ---------- Commande « appforge passation » ----------

test('etat : projet neuf → accord jamais demandé, aucune note', () => {
  const d = projet({ plan: null });
  const r = pass(d, ['etat']);
  assert.equal(r.code, 0);
  const e = JSON.parse(r.out);
  assert.equal(e.accord, null);
  assert.equal(e.note, null);
  assert.equal(e.seuils.etape, 60_000);
});

test('accord : oui ou non, enregistré une fois pour le projet', () => {
  const d = projet({ plan: null });
  assert.notEqual(pass(d, ['accord', 'peut-etre']).code, 0);
  assert.equal(pass(d, ['accord', 'non']).code, 0);
  assert.equal(etatPassation(d).accord, false);
  assert.equal(pass(d, ['accord', 'oui']).code, 0);
  assert.equal(etatPassation(d).accord, true);
});

test('point : accord jamais demandé → la commande demande de poser la question, sans rien écrire', () => {
  const d = apresInterview({ accord: null });
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  assert.equal(r.code, 0);
  assert.match(r.out, /^DÉCISION : ACCORD/m);
  assert.match(r.out, /appforge passation accord oui/);
  assert.equal(etatPassation(d).note ?? null, null);
});

test('point : refusé au milieu d\'une tranche, et rien n\'est écrit', () => {
  const d = projet();
  pass(d, ['accord', 'oui']);
  appforge(d, ['taches', 'demarrer', 'T-01']);
  const r = pass(d, ['point', '--motif', 'construction', '--fait', 'x'], { APPFORGE_TRANSCRIPT: conversation(900_000), APPFORGE_ATELIER: '1' });
  assert.notEqual(r.code, 0);
  assert.match(r.err + r.out, /T-01/);
  assert.match(r.err + r.out, /milieu d'une tranche/);
  assert.equal(etatPassation(d).note ?? null, null);
});

test('point : il faut dire ce qui vient d\'être fait, et un motif connu', () => {
  const d = apresInterview();
  assert.notEqual(pass(d, ['point', '--motif', 'etape']).code, 0);
  assert.notEqual(pass(d, ['point', '--fait', 'x']).code, 0);
  assert.notEqual(pass(d, ['point', '--motif', 'envie', '--fait', 'x']).code, 0);
});

test('point : conversation légère → on enchaîne dans la même session, sans note', () => {
  const d = apresInterview();
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(20_000) });
  assert.equal(r.code, 0);
  assert.match(r.out, /^DÉCISION : ENCHAINER/m);
  assert.match(r.out, /appforge passation reprendre/);
  assert.equal(etatPassation(d).note ?? null, null);
  assert.equal(etatPassation(d).point.enchainer, true);
});

test('point : taille de conversation inconnue → on enchaîne, et la commande le dit', () => {
  const d = apresInterview();
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.']);
  assert.match(r.out, /^DÉCISION : ENCHAINER/m);
  assert.match(r.out, /indisponible/);
});

test('point : conversation lourde, sans lanceur → note écrite avec les quatre informations, et /clear à afficher', () => {
  const d = apresInterview();
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée : brief, exigences et décisions écrits.', '--question', 'Quel nom pour l\'application ?'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  assert.match(r.out, /\/clear/);
  const n = etatPassation(d).note;
  assert.equal(n.statut, 'en_attente');
  assert.equal(n.mode, 'clear');
  assert.equal(n.etape, 'maquette'); // l'étape
  assert.match(n.fait, /Interview validée/); // ce qui vient d'être fait
  assert.match(n.prochaine, /maquette/); // la prochaine action, calculée depuis l'état du projet
  assert.equal(n.question, 'Quel nom pour l\'application ?'); // la question en attente
  assert.equal(n.session_avant, 'session-a');
  assert.equal(n.jetons, 90_000);
  assert.ok(n.ecrite_le);
  // Recopiée en clair dans le journal du projet.
  const journal = readFileSync(join(d, 'projet', 'PROGRESSION.md'), 'utf8');
  assert.match(journal, /Passation/);
  assert.match(journal, /Interview validée : brief/);
  assert.match(journal, /Quel nom pour l'application/);
  assert.match(journal, /maquette/);
  // Et tracée, pour pouvoir prouver l'ordre des événements.
  const t = trace(d);
  assert.equal(t.at(-1).evenement, 'note');
  assert.equal(t.at(-1).session, 'session-a');
});

test('point : conversation lourde, avec le lanceur → la session neuve sera ouverte par le lanceur, pas de /clear', () => {
  const d = apresInterview();
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000), APPFORGE_ATELIER: '1' });
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  assert.doesNotMatch(r.out, /\/clear/);
  assert.equal(etatPassation(d).note.mode, 'lanceur');
  assert.equal(etatPassation(d).note.question, null);
});

test('point : entre deux tranches → continue tant que c\'est léger ou sans lanceur ; passation si lourd avec lanceur', () => {
  const d = entreDeuxTranches();
  const args = ['point', '--motif', 'construction', '--fait', 'T-01 validée.'];
  assert.match(pass(d, args, { APPFORGE_TRANSCRIPT: conversation(100_000), APPFORGE_ATELIER: '1' }).out, /^DÉCISION : CONTINUER/m);
  assert.match(pass(d, args, { APPFORGE_TRANSCRIPT: conversation(200_000) }).out, /^DÉCISION : CONTINUER/m);
  assert.equal(etatPassation(d).note ?? null, null);
  const r = pass(d, args, { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  assert.match(r.out, /^DÉCISION : PASSATION/m);
  const n = etatPassation(d).note;
  assert.equal(n.motif, 'construction');
  assert.equal(n.etape, 'construction');
  assert.match(n.prochaine, /T-0[23]/);
});

test('point : session du pilote → rien n\'est écrit', () => {
  const d = entreDeuxTranches();
  const r = pass(d, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(900_000), APPFORGE_ATELIER: '1', APPFORGE_PILOTE: '1' });
  assert.equal(r.code, 0);
  assert.match(r.out, /^DÉCISION : PILOTE/m);
  assert.equal(etatPassation(d).note ?? null, null);
});

test('point : accord refusé → la suite est proposée comme avant', () => {
  const d = apresInterview({ accord: 'non' });
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(900_000), APPFORGE_ATELIER: '1' });
  assert.match(r.out, /^DÉCISION : PROPOSER/m);
  assert.equal(etatPassation(d).note ?? null, null);
});

test('point : seuil réglé dans le projet', () => {
  const d = apresInterview();
  appforge(d, ['etat', 'ecrire', 'passation.seuils.etape', '5000']);
  assert.match(pass(d, ['point', '--motif', 'etape', '--fait', 'x'], { APPFORGE_TRANSCRIPT: conversation(20_000) }).out, /^DÉCISION : PASSATION/m);
});

// ---------- Reprise ----------

test('reprendre : sans passation en attente → refus (une phrase anodine ne lance pas une étape lourde)', () => {
  const d = apresInterview();
  const r = pass(d, ['reprendre']);
  assert.notEqual(r.code, 0);
  assert.match(r.err + r.out, /Aucune passation/);
});

test('reprendre : après une note → affiche la procédure de la bonne étape et marque la note « reprise »', () => {
  const d = apresInterview();
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  const r = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Interview validée\./);
  assert.match(r.out, /La maquette : voir les écrans avant de construire/); // le titre de la procédure de la maquette
  assert.doesNotMatch(r.out, /\$ARGUMENTS/);
  assert.doesNotMatch(r.out, /^name: /m); // l'en-tête technique du skill n'est pas recopié
  const n = etatPassation(d).note;
  assert.equal(n.statut, 'reprise');
  assert.equal(n.session_apres, 'session-b');
  assert.ok(n.reprise_le);
  assert.equal(trace(d).at(-1).evenement, 'reprise');
  assert.equal(trace(d).at(-1).session, 'session-b');
  // Une note ne se reprend qu'une fois.
  assert.notEqual(pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-c' }).code, 0);
});

test('reprendre : la question en attente est rendue à la session neuve', () => {
  const d = apresInterview();
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.', '--question', 'Quel nom pour l\'application ?'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  const r = pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.match(r.out, /Quel nom pour l'application \?/);
});

test('reprendre : après un point « enchaîner » (conversation légère), dans la même session', () => {
  const d = apresInterview();
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(20_000) });
  const r = pass(d, ['reprendre']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /La maquette : voir les écrans avant de construire/);
  assert.equal(etatPassation(d).point ?? null, null);
  assert.notEqual(pass(d, ['reprendre']).code, 0);
});

test('reprendre : la procédure suit l\'étape du projet (plan, construction)', () => {
  const d = apresInterview();
  appforge(d, ['etat', 'ecrire', 'maquette.validee', 'true']);
  appforge(d, ['etat', 'etape', 'plan']);
  pass(d, ['point', '--motif', 'etape', '--fait', 'Maquette validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  assert.match(pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' }).out, /Planifier : du besoin validé au plan verrouillé/);

  const c = entreDeuxTranches();
  pass(c, ['point', '--motif', 'construction', '--fait', 'T-01 validée.'], { APPFORGE_TRANSCRIPT: conversation(200_000), APPFORGE_ATELIER: '1' });
  const r = pass(c, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.match(r.out, /Construire : la boucle des tranches/);
  assert.doesNotMatch(r.out, /\$\{CLAUDE_SESSION_ID\}/);
  assert.match(r.out, /--session session-b/);
});

test('pas de nouvelle passation sans progrès : après une reprise, le même point n\'en redéclenche pas', () => {
  const d = apresInterview();
  const lourd = { APPFORGE_TRANSCRIPT: conversation(90_000) };
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], lourd);
  pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  const r = pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { ...lourd, CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.match(r.out, /^DÉCISION : ENCHAINER/m);
  assert.equal(etatPassation(d).note.statut, 'reprise');
});

test('annuler : la note en attente est abandonnée, et ne peut plus être reprise', () => {
  const d = apresInterview();
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  assert.equal(pass(d, ['annuler', '--raison', 'essai']).code, 0);
  assert.equal(etatPassation(d).note.statut, 'annulee');
  assert.notEqual(pass(d, ['reprendre']).code, 0);
  assert.equal(pass(d, ['annuler']).code, 0); // sans note en attente : ne fait rien, sans erreur
});

test('lire : la note en clair ; résumé d\'état : une ligne signale la passation en attente', () => {
  const d = apresInterview();
  assert.match(pass(d, ['lire']).out, /Aucune passation/);
  assert.doesNotMatch(appforge(d, ['etat', 'resume']).out, /Passation en attente/);
  pass(d, ['point', '--motif', 'etape', '--fait', 'Interview validée.', '--question', 'Quel nom ?'], { APPFORGE_TRANSCRIPT: conversation(90_000) });
  const l = pass(d, ['lire']).out;
  assert.match(l, /Interview validée\./);
  assert.match(l, /Quel nom \?/);
  assert.match(l, /maquette/);
  const r = appforge(d, ['etat', 'resume']).out;
  assert.match(r, /Passation en attente/);
  assert.match(r, /appforge passation reprendre/);
  assert.ok(r.length < 2000);
  pass(d, ['reprendre'], { CLAUDE_CODE_SESSION_ID: 'session-b' });
  assert.doesNotMatch(appforge(d, ['etat', 'resume']).out, /Passation en attente/);
});

test('hors projet : message clair ; commande inconnue : usage', () => {
  const d = dossierTemp();
  assert.match(pass(d, ['etat']).err, /n'est pas un projet appforge/);
  const p = projet({ plan: planSimple() });
  assert.notEqual(pass(p, ['nimporte']).code, 0);
  assert.match(pass(p, []).out, /Usage : appforge passation/);
});
