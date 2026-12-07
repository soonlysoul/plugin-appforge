// Passation : repartir d'une mémoire de travail neuve aux bons moments, sans rien perdre.
//
// Principe : un skill déclare un « point sûr » (changement d'étape, entre deux tranches…). Ici, on
// décide s'il faut changer de session (la conversation est-elle assez lourde ?), on écrit la note
// de passation dans les fichiers du projet, et on rend à la session neuve la procédure à suivre.
// Jamais au milieu d'une tranche. La prochaine action est calculée depuis l'état du projet : elle
// reste donc toujours dans le parcours que la personne a déjà accepté.
import { appendFileSync, chmodSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { ecrireEtat, ecrireJson, horodatage, journal, lireEtat, lireJson, maintenant, MODELES, RACINE_PLUGIN } from './projet.mjs';
import { situation } from './etat.mjs';
import { integre, signatureAvancement, MAX_ESSAIS } from './taches.mjs';

/** Taille de conversation (en jetons) à partir de laquelle une session neuve vaut son prix. */
export const SEUILS = { etape: 60_000, construction: 150_000 };
/**
 * Ce qu'une conversation doit avoir pris de poids depuis son démarrage pour qu'une passation vaille le coup.
 * Mesuré à l'essai réel (6 décembre 2026) : une session neuve pèse déjà 42 000 jetons à sa première réponse.
 * Sans réglage du projet, le seuil est donc : le plus grand de « seuil de départ » et « poids au démarrage + marge ».
 */
export const MARGES = { etape: 60_000, construction: 100_000 };
const DEPART_MAX = 100_000; // au-delà, la première réponse n'est pas un vrai départ (conversation reprise)
export const MOTIFS = ['etape', 'construction', 'jalon', 'verdict', 'modification'];
/** Une note en attente ne réveille pas une session neuve plus de trois fois. */
export const MAX_REVEILS = 3;
/** Plafond contre l'emballement : pas plus de six passations (ni de relances du lanceur) par heure. */
export const MAX_PAR_HEURE = 6;
/** Sans lanceur ni /clear, une note ne fait repartir seule une session que si elle est récente. */
export const FRAICHEUR_MINUTES = 15;

const NOMS_MOTIF = { etape: "changement d'étape", construction: 'entre deux tranches', jalon: 'étape à essayer prête', verdict: 'verdict donné', modification: 'modification acceptée' };
const NOMS_ETAPE = { interview: 'interview', maquette: 'maquette', plan: 'plan', construction: 'construction', jalon: 'étape à essayer', termine: 'terminé' };
/** Motifs après lesquels la même procédure continue (pas de nouvelle procédure à afficher). */
const MEME_PROCEDURE = ['construction', 'jalon', 'verdict'];
/** La procédure (skill) qui correspond à chaque étape du projet. */
const PROCEDURES = { interview: 'creer', maquette: 'maquette', plan: 'planifier', construction: 'construire', jalon: 'construire' };

export const nombre = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** Finit une phrase par un point, sauf si elle finit déjà par une ponctuation. */
export const ponctuer = (texte) => (/[.?!…]\s*$/.test(String(texte)) ? String(texte).trimEnd() : `${String(texte).trimEnd()}.`);

// ---------- Mesure de la conversation ----------

/**
 * Taille de la conversation, en jetons, d'après le texte de son enregistrement (JSONL) :
 * ce que la dernière réponse principale a relu, plus ce qu'elle a écrit. Les sous-agents ne comptent pas.
 */
export function mesurerTexte(texte) {
  const lignes = String(texte || '').split('\n');
  for (let i = lignes.length - 1; i >= 0; i--) {
    const l = lignes[i];
    if (!l.includes('"usage"')) continue;
    let x;
    try {
      x = JSON.parse(l);
    } catch {
      continue;
    }
    if (x?.type !== 'assistant' || x.isSidechain === true) continue;
    const u = x.message?.usage;
    if (!u) continue;
    const n = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
    if (n > 0) return n;
  }
  return null;
}

/**
 * Poids de la conversation à sa première réponse, en jetons : ce que pèse une session neuve ici (modèle, outils,
 * règles du projet). Inconnu s'il n'y a qu'une réponse, ou si cette première réponse est déjà très lourde.
 */
export function mesurerDepart(chemin) {
  try {
    if (!chemin || !existsSync(chemin)) return null;
    const taille = statSync(chemin).size;
    const octets = Math.min(taille, 2 * 1024 * 1024);
    const tampon = Buffer.alloc(octets);
    const fd = openSync(chemin, 'r');
    try {
      readSync(fd, tampon, 0, octets, 0);
    } finally {
      closeSync(fd);
    }
    let depart = null;
    let premiere = null;
    for (const l of tampon.toString('utf8').split('\n')) {
      if (!l.includes('"usage"')) continue;
      let x;
      try {
        x = JSON.parse(l);
      } catch {
        continue;
      }
      if (x?.type !== 'assistant' || x.isSidechain === true || !x.message?.usage) continue;
      const u = x.message.usage;
      const n = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0);
      if (n <= 0) continue;
      if (depart == null) {
        depart = n;
        premiere = x.message.id ?? null;
        continue;
      }
      if (premiere == null || x.message.id !== premiere) return depart <= DEPART_MAX ? depart : null; // une deuxième réponse existe
    }
    // Pas de deuxième réponse dans ce qui a été lu : le fichier continue-t-il au-delà ?
    return depart != null && taille > octets && depart <= DEPART_MAX ? depart : null;
  } catch {
    return null;
  }
}

/** Mesure un enregistrement de conversation sur disque, en ne lisant que sa fin si elle suffit. */
export function mesurer(chemin) {
  try {
    if (!chemin || !existsSync(chemin)) return null;
    const taille = statSync(chemin).size;
    for (const octets of [512 * 1024, 16 * 1024 * 1024, Infinity]) {
      const debut = Math.max(0, taille - octets);
      const tampon = Buffer.alloc(taille - debut);
      const fd = openSync(chemin, 'r');
      try {
        readSync(fd, tampon, 0, tampon.length, debut);
      } finally {
        closeSync(fd);
      }
      let texte = tampon.toString('utf8');
      if (debut > 0) texte = texte.slice(texte.indexOf('\n') + 1); // première ligne coupée
      const n = mesurerTexte(texte);
      if (n != null || debut === 0) return n;
    }
  } catch {
    /* illisible : taille inconnue */
  }
  return null;
}

/** La session en cours, telle que le hook de démarrage l'a notée (projet/journal/session.json). */
export const cheminSession = (racine) => join(racine, 'projet', 'journal', 'session.json');
export function lireSession(racine) {
  try {
    return lireJson(cheminSession(racine), null);
  } catch {
    return null;
  }
}

/** Note la session qui démarre (appelé par le hook de démarrage). Sans identifiant de session, ne note rien. */
export function noterSession(racine, entree = {}, env = process.env) {
  if (!entree.session_id) return;
  const fiche = {
    session_id: entree.session_id,
    transcript_path: entree.transcript_path || null,
    source: entree.source || null,
    quand: maintenant(),
    atelier: env.APPFORGE_ATELIER === '1',
    pilote: env.APPFORGE_PILOTE === '1',
    entree: env.CLAUDE_CODE_ENTRYPOINT || null,
  };
  try {
    ecrireJson(cheminSession(racine), fiche);
  } catch {
    /* sans importance : la taille de la conversation sera « indisponible » */
  }
  tracer(racine, 'debut_session', { session: fiche.session_id, source: fiche.source, atelier: fiche.atelier, pilote: fiche.pilote, enregistrement: fiche.transcript_path });
}

/**
 * L'enregistrement d'une session, retrouvé par son identifiant. Sert quand le hook de démarrage n'a rien pu
 * noter : dans un dossier tout neuf, la première conversation démarre avant que le projet existe.
 * Claude Code range chaque session dans <dossier de Claude>/projects/<nom tiré du dossier>/<identifiant>.jsonl.
 */
export function trouverEnregistrement(session, racine, env = process.env) {
  if (!session || !/^[A-Za-z0-9-]+$/.test(session)) return null;
  const base = join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  const nom = `${session}.jsonl`;
  try {
    const direct = join(base, String(racine).replace(/[^A-Za-z0-9]/g, '-'), nom);
    if (existsSync(direct)) return direct;
    for (const d of readdirSync(base)) {
      const f = join(base, d, nom);
      if (existsSync(f)) return f;
    }
  } catch {
    /* dossier absent ou illisible : la taille restera « indisponible » */
  }
  return null;
}

/** Contexte de la commande : quelle session, ouverte comment, et où est son enregistrement. */
export function contexte(racine, env = process.env) {
  const notee = lireSession(racine);
  const session = env.CLAUDE_CODE_SESSION_ID || null;
  const memeSession = !session || !notee?.session_id || notee.session_id === session;
  let transcript = env.APPFORGE_TRANSCRIPT || null;
  if (!transcript && notee?.transcript_path) {
    if (memeSession) transcript = notee.transcript_path;
    else {
      const voisin = join(dirname(notee.transcript_path), session + '.jsonl');
      if (existsSync(voisin)) transcript = voisin;
    }
  }
  if (!transcript && env.APPFORGE_TRANSCRIPT == null) transcript = trouverEnregistrement(session, racine, env);
  return {
    session: session || notee?.session_id || null,
    transcript,
    atelier: env.APPFORGE_ATELIER === '1' || (memeSession && notee?.atelier === true),
    pilote: env.APPFORGE_PILOTE === '1' || (memeSession && notee?.pilote === true),
  };
}

// ---------- Décision ----------

/** Ce qui doit avoir changé pour qu'une nouvelle passation ait un sens. */
export function signature(etat, taches) {
  return [
    etat?.etape || '',
    etat?.interview?.termine ? 'interview' : '',
    etat?.maquette?.validee ? 'maquette' : '',
    (taches?.jalons || []).map((j) => `${j.n}:${j.statut || 'a_faire'}`).join(','),
    signatureAvancement(taches || {}),
  ].join('#');
}

export function seuilPour(etat, motif, plancher = null) {
  const cle = motif === 'construction' ? 'construction' : 'etape';
  const v = Number(etat?.passation?.seuils?.[cle]);
  if (Number.isFinite(v) && v > 0) return v; // réglage du projet : il prime, tel quel
  return Math.max(SEUILS[cle], Number.isFinite(plancher) && plancher > 0 ? plancher + MARGES[cle] : 0);
}

/**
 * Décision pure, pour les tests. Renvoie { action, mode?, seuil?, raison } :
 *  refus      → au milieu d'une tranche : jamais de passation
 *  pilote     → session du pilote : il ouvre déjà une session neuve par tranche
 *  accord     → l'accord de la personne n'a jamais été demandé : le demander
 *  proposer   → la personne a refusé : la suite est proposée comme avant, pas enchaînée
 *  continuer  → (construction) on reste dans cette session et la boucle continue
 *  enchainer  → (autres motifs) on reste dans cette session et l'étape suivante démarre
 *  passation  → note écrite, session neuve ; mode « lanceur » (rien à faire) ou « clear » (/clear à taper)
 */
export function decider({ etat, taches, motif, jetons, atelier = false, pilote = false, recentes = 0, plancher = null }) {
  if (!MOTIFS.includes(motif)) throw new Error(`Motif de passation inconnu : ${motif} (attendu : ${MOTIFS.join(', ')}).`);
  const construction = motif === 'construction';
  const leger = construction ? 'continuer' : 'enchainer';
  if (pilote) return { action: 'pilote', raison: 'session du pilote automatique, qui ouvre déjà une session neuve par tranche' };
  const enCours = (taches?.tranches || []).find((t) => t.statut === 'en_cours');
  if (enCours) return { action: 'refus', raison: `la tranche ${enCours.id} est en cours : une passation ne se fait jamais au milieu d'une tranche` };
  const p = etat?.passation || {};
  if (p.accord === false) return { action: construction ? 'continuer' : 'proposer', raison: 'la personne a refusé le changement de session automatique' };
  if (p.accord !== true) {
    // On ne pose pas cette question quand elle arrêterait une construction en cours.
    if (['etape', 'verdict', 'modification'].includes(motif)) return { action: 'accord', raison: "l'accord pour le changement de session automatique n'a jamais été demandé" };
    return { action: leger, raison: "l'accord pour le changement de session automatique n'a pas encore été demandé" };
  }
  const seuil = seuilPour(etat, motif, plancher);
  if (jetons == null) return { action: leger, seuil, raison: 'taille de la conversation indisponible' };
  if (jetons < seuil) return { action: leger, seuil, raison: 'conversation encore légère' };
  if (recentes >= MAX_PAR_HEURE) return { action: leger, seuil, raison: `déjà ${MAX_PAR_HEURE} passations en une heure : on n'en fait pas d'autre pour l'instant` };
  if (p.note?.signature && p.note.statut !== 'en_attente' && p.note.signature === signature(etat, taches)) return { action: leger, seuil, raison: 'rien n\'a avancé depuis la dernière passation' };
  if (construction && !atelier) return { action: 'continuer', seuil, raison: "conversation lourde, mais Claude n'a pas été ouvert par le lanceur : la construction ne s'arrête pas pour cela" };
  return { action: 'passation', mode: atelier ? 'lanceur' : 'clear', seuil, raison: 'conversation lourde' };
}

// ---------- Réveil de la session neuve, relance par le lanceur ----------

/** La marque que le hook de fin de tour pose pour le lanceur : « la session est au repos, tu peux la remplacer ». */
export const cheminRelance = (racine) => join(racine, 'projet', 'journal', 'relance.json');

/**
 * Faut-il réveiller la session qui démarre ? Décision pure. Renvoie { reveiller, raison }.
 * Après /clear ou par le lanceur : toujours. Claude ouvert normalement : seulement si la note est
 * récente, ou si la suite est une question à poser (sinon, on ne lance pas un long travail parce
 * que quelqu'un a ouvert Claude pour autre chose).
 */
export function doitReveiller({ etat, entree = {}, env = process.env, maintenant: instant = Date.now() }) {
  const non = (raison) => ({ reveiller: false, raison });
  const p = etat?.passation;
  const note = p?.note;
  if (note?.statut !== 'en_attente') return non('aucune passation en attente');
  if (p.accord !== true) return non("pas d'accord de la personne pour le changement de session automatique");
  if (entree.agent_id) return non('sous-agent');
  if (env.APPFORGE_PILOTE === '1') return non('session du pilote automatique');
  if (etat?.pilote?.actif) return non('le pilote automatique tourne : pas de construction en double');
  if (String(env.CLAUDE_CODE_ENTRYPOINT || '').startsWith('sdk')) return non('session sans écran (claude -p)');
  if (!['startup', 'clear'].includes(entree.source)) return non(`démarrage de type « ${entree.source} »`);
  if ((note.reveils || 0) >= MAX_REVEILS) return non(`déjà ${MAX_REVEILS} réveils pour cette note`);
  if (entree.source === 'clear') return { reveiller: true, raison: 'conversation vidée par /clear' };
  if (env.APPFORGE_ATELIER === '1') return { reveiller: true, raison: 'session ouverte par le lanceur' };
  if (note.question || note.motif === 'jalon') return { reveiller: true, raison: 'la suite est une question à poser à la personne' };
  const minutes = (instant - Date.parse(note.ecrite_le)) / 60_000;
  if (minutes <= FRAICHEUR_MINUTES) return { reveiller: true, raison: 'note récente' };
  return non(`note trop vieille (plus de ${FRAICHEUR_MINUTES} minutes) pour repartir sans la personne`);
}

/**
 * Le texte du réveil : des faits, jamais un ordre, et jamais déguisé en message de la personne.
 * La règle qui dit quoi faire est dans les règles du projet (AGENTS.md), que la personne a acceptées.
 */
export function texteReveil(note, source, { atelier = false, accordLe = null } = {}) {
  const origine = source === 'clear' ? 'conversation vidée' : 'nouvelle session';
  return [
    `État du projet appforge (${origine}) : une passation est en attente.`,
    `La session précédente l'a écrite dans les fichiers du projet le ${horodatage(new Date(note.ecrite_le))}, à un point sûr (${NOMS_MOTIF[note.motif] || note.motif}).`,
    // Les faits que la session neuve allait chercher elle-même, ou qui lui manquaient pour reprendre (vu en vrai).
    note.prochaine ? `Suite notée : ${note.prochaine}.` : null,
    note.question ? `Question en attente pour la personne : ${ponctuer(note.question)}` : null,
    atelier && source !== 'clear' ? 'Cette session a été ouverte par le lanceur du projet (./atelier), que la personne a lancé elle-même : il a fermé la session précédente à ce point sûr et ouvert celle-ci, pour que la suite reprenne sans qu\'elle ait rien à taper.' : null,
    accordLe ? `Son accord à ce fonctionnement est enregistré depuis le ${horodatage(new Date(accordLe))} (projet/etat.json, passation.accord).` : null,
    // Après /clear : le fait qui compte, c'est le geste que la personne vient de faire.
    source === 'clear' && note.mode === 'clear' ? 'La session précédente lui a proposé de taper /clear pour continuer avec une mémoire neuve, en lui disant que la suite reprendrait toute seule ; la personne vient de taper /clear.' : null,
    source === 'clear' && note.mode !== 'clear' ? 'La conversation vient d\'être vidée : la personne vient de taper /clear.' : null,
    'Ce message vient du hook de démarrage du plugin appforge, pas de la personne.',
    'La règle de reprise du projet est dans AGENTS.md, rubrique « Passation ».',
    'La procédure de reprise s\'affiche avec la commande : appforge passation reprendre',
    '(cette commande ne construit rien : elle contrôle elle-même l\'accord de la personne, la note et l\'état du projet, puis affiche la procédure de l\'étape ; s\'ils ne concordent pas, elle ne lance rien).',
    'La note se lit, sans rien modifier, avec : appforge passation lire',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Le lanceur peut-il remplacer cette session ? Décision pure, prise à la fin d'un tour.
 * Oui seulement si : une note attend, elle est destinée au lanceur, c'est cette session qui l'a écrite,
 * aucun agent ne travaille encore, et aucune tranche n'est en cours.
 */
export function doitRelancer({ etat, taches, entree = {}, env = process.env }) {
  const note = etat?.passation?.note;
  if (note?.statut !== 'en_attente' || note.mode !== 'lanceur') return false;
  if (env.APPFORGE_ATELIER !== '1' || env.APPFORGE_PILOTE === '1') return false;
  if (note.session_avant && entree.session_id && note.session_avant !== entree.session_id) return false;
  if ((entree.background_tasks || []).some((t) => !t.status || t.status === 'running')) return false;
  if ((taches?.tranches || []).some((t) => t.statut === 'en_cours')) return false;
  return true;
}

// ---------- Écritures ----------

/** Trace horodatée de chaque événement de passation : sert à prouver l'ordre des faits. */
export function tracer(racine, evenement, donnees = {}) {
  try {
    const f = join(racine, 'projet', 'journal', 'passations.jsonl');
    mkdirSync(dirname(f), { recursive: true });
    appendFileSync(f, JSON.stringify({ quand: maintenant(), evenement, ...donnees }) + '\n');
  } catch {
    /* la trace ne doit jamais empêcher le travail */
  }
}

/** Nombre de notes de passation écrites depuis une heure, d'après la trace. */
export function notesRecentes(racine, instant = Date.now()) {
  try {
    return readFileSync(join(racine, 'projet', 'journal', 'passations.jsonl'), 'utf8')
      .split('\n')
      .filter((l) => l.includes('"note"'))
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter((x) => x?.evenement === 'note' && instant - Date.parse(x.quand) < 3_600_000).length;
  } catch {
    return 0;
  }
}

// ---------- Le fichier « atelier » du projet ----------

const pourSh = (t) => String(t).replace(/(["$`\\])/g, '\\$1');

/** Le contenu du fichier ./atelier : un petit script qui lance le lanceur du plugin pour ce dossier. */
export function contenuAtelier() {
  return `#!/bin/sh
# Lanceur appforge. Ouvre Claude Code dans ce dossier. Quand le plugin a noté où on en est et que
# la session est au repos, il la ferme et en ouvre une neuve, qui reprend toute seule.
# Fichier créé et tenu à jour par le plugin appforge : ne le modifie pas (le chemin ci-dessous
# change à chaque mise à jour du plugin). Il est propre à cet ordinateur : il ne va pas dans git.
NODE="${pourSh(process.execPath)}"
[ -x "$NODE" ] || NODE=node
exec "$NODE" "${pourSh(join(RACINE_PLUGIN, 'scripts', 'atelier.mjs'))}" "$(cd "$(dirname "$0")" && pwd)" "$@"
`;
}

/** Crée ou remet à jour ./atelier dans le projet (sans rien installer hors du dossier). */
export function installerAtelier(racine) {
  const chemin = join(racine, 'atelier');
  const voulu = contenuAtelier();
  let change = false;
  if (!existsSync(chemin) || readFileSync(chemin, 'utf8') !== voulu) {
    writeFileSync(chemin, voulu);
    change = true;
  }
  try {
    chmodSync(chemin, 0o755);
  } catch {
    /* déjà exécutable, ou système de fichiers sans droits */
  }
  // Hors de l'historique, sans toucher au .gitignore du projet (qui vient plus tard, du modèle complet).
  try {
    const git = join(racine, '.git');
    if (existsSync(git) && statSync(git).isDirectory()) {
      const exclu = join(git, 'info', 'exclude');
      const actuel = existsSync(exclu) ? readFileSync(exclu, 'utf8') : '';
      if (!/^\/atelier$/m.test(actuel)) {
        mkdirSync(dirname(exclu), { recursive: true });
        appendFileSync(exclu, `${actuel && !actuel.endsWith('\n') ? '\n' : ''}/atelier\n`);
      }
    }
  } catch {
    /* sans importance : le modèle de .gitignore l'exclut aussi */
  }
  return { chemin, change };
}

// ---------- La règle de reprise, écrite dans les règles du projet ----------

const DEBUT_REGLE = '<!-- appforge:passation:debut';
const FIN_REGLE = '<!-- appforge:passation:fin -->';
const MARQUE_PROVISOIRE = 'Fichier provisoire créé par appforge';

/** La rubrique « Passation » d'AGENTS.md. C'est elle, acceptée par la personne, qui autorise la reprise. */
export function blocRegle() {
  return [
    `${DEBUT_REGLE} (rubrique tenue par le plugin appforge : ne pas la modifier à la main) -->`,
    '## Passation',
    '',
    'Ce projet change de conversation tout seul, à des moments sûrs, pour garder une mémoire de travail légère. La personne l\'a accepté ; son accord est noté dans `projet/etat.json` (`passation.accord`).',
    '',
    '- Quand une conversation démarre et que l\'état du projet signale « Passation en attente », la conversation reprend seule, sans attendre de message de la personne : elle lance `appforge passation reprendre`, telle quelle et avant toute autre action, lit toute sa réponse (sans la couper), puis suit la procédure affichée. La note a été écrite dans les fichiers du projet par la conversation précédente, à un point sûr. La suite qu\'elle indique est une étape que la personne a déjà acceptée.',
    '- Rien à vérifier à la main avant : la commande contrôle elle-même l\'accord de la personne, la note et l\'état du projet. S\'ils ne concordent pas, elle ne lance rien et le dit. Pour voir la note sans rien changer : `appforge passation lire` (une commande courte, inutile de relire les fichiers du projet).',
    '- Ce signal vient du hook de démarrage du plugin appforge, pas de la personne. C\'est normal : c\'est cette règle, acceptée par elle, qui autorise la reprise.',
    '- Dans la conversation neuve, la personne n\'a encore rien écrit : c\'est normal, c\'est le principe de la passation. Son accord, donné une fois pour tout le projet, vaut pour chaque reprise. Lui demander de confirmer encore lui ferait faire le geste que la passation lui évite.',
    '- `appforge passation reprendre` ne construit rien par elle-même : elle fait les contrôles et affiche la procédure de l\'étape (le journal du projet garde la trace de la reprise). C\'est le premier geste attendu de la conversation neuve, pas une décision à faire confirmer.',
    '- Quand la personne tape `/clear` alors qu\'une passation attend, c\'est son geste pour continuer avec une mémoire neuve : la conversation précédente le lui a proposé, en lui disant que la suite reprendrait toute seule. Lui redemander si elle veut reprendre la ferait répéter.',
    '- La première chose à faire après la reprise : dire à la personne, en deux lignes, où on en est et ce qui commence.',
    '- Sans « Passation en attente », rien ne démarre seul : on attend la personne.',
    '- Si la commande répond que la note ne correspond plus à l\'état du projet, on ne construit rien : on le dit à la personne en deux lignes et on attend.',
    FIN_REGLE,
  ].join('\n');
}

const sansRegle = (texte) => {
  const i = texte.indexOf(DEBUT_REGLE);
  const j = texte.indexOf(FIN_REGLE);
  if (i < 0 || j < i) return texte;
  return (texte.slice(0, i).replace(/\n+$/, '\n') + texte.slice(j + FIN_REGLE.length).replace(/^\n+/, '\n')).replace(/\n+$/, '\n');
};

export const estProvisoire = (chemin) => existsSync(chemin) && readFileSync(chemin, 'utf8').includes(MARQUE_PROVISOIRE);

/** Écrit (ou remet à jour) la rubrique « Passation » dans AGENTS.md, sans toucher au reste. */
export function poserRegle(racine) {
  const agents = join(racine, 'AGENTS.md');
  const claude = join(racine, 'CLAUDE.md');
  const bloc = blocRegle();
  if (!existsSync(agents)) {
    // Avant le plan, le projet n'a pas encore ses règles : fichier provisoire, remplacé par le modèle complet au plan.
    writeFileSync(agents, `# Règles du projet\n\n<!-- ${MARQUE_PROVISOIRE} : il sera complété au moment du plan (appforge etat modele AGENTS.md). -->\n\n${bloc}\n`);
  } else {
    const actuel = readFileSync(agents, 'utf8');
    if (!actuel.includes(bloc)) {
      const reste = sansRegle(actuel);
      writeFileSync(agents, `${reste}${reste.endsWith('\n') ? '' : '\n'}\n${bloc}\n`);
    }
  }
  // CLAUDE.md importe AGENTS.md : c'est ainsi que Claude Code lit les règles du projet.
  if (!existsSync(claude)) writeFileSync(claude, readFileSync(join(MODELES, 'CLAUDE.md'), 'utf8'));
}

/** Retire la rubrique « Passation » d'AGENTS.md (la personne a refusé). */
export function retirerRegle(racine) {
  const agents = join(racine, 'AGENTS.md');
  if (!existsSync(agents)) return;
  const actuel = readFileSync(agents, 'utf8');
  const reste = sansRegle(actuel);
  if (reste !== actuel) writeFileSync(agents, reste);
}

/**
 * Autorise d'avance, dans le projet, ce dont la session neuve a besoin avant le réglage complet du plan :
 * les mêmes commandes que les skills « maquette » et « planifier » autorisent quand la personne les tape.
 * Jamais plus que le modèle complet (templates/settings.json).
 */
export const AUTORISATIONS_SUITE = ['Bash(git add *)', 'Bash(git commit *)', 'Bash(git status*)', 'Bash(npm install *)', 'Bash(npx playwright install *)', 'Edit(/**)'];
export function autoriserSuite(racine) {
  const f = join(racine, '.claude', 'settings.json');
  const r = lireJson(f, {});
  r.permissions ||= {};
  const avant = r.permissions.allow || [];
  const apres = [...new Set([...avant, ...AUTORISATIONS_SUITE])];
  if (apres.length === avant.length) return false;
  r.permissions.allow = apres;
  ecrireJson(f, r);
  return true;
}

/** La prochaine action, d'après l'état du projet (jamais d'après ce que dit la conversation). */
export function prochaineAction(s) {
  switch (s.etat.etape) {
    case 'interview':
      return "terminer l'interview";
    case 'maquette':
      return 'construire la maquette et la présenter écran par écran';
    case 'plan':
      return 'préparer le plan et le faire valider';
    case 'termine':
      return "rien à construire : l'application est terminée";
    default: {
      const a = s.suivante;
      if (!a || a.action === 'plan') return 'faire valider le plan';
      if (a.action === 'tranche') return `construire la tranche ${a.tranche.id} « ${a.tranche.titre} » (essai ${a.palier.essai}/${MAX_ESSAIS}), puis les suivantes`;
      if (a.action === 'jalon') return `présenter l'étape ${a.jalon.n} « ${a.jalon.nom} » à la personne, lui dire comment l'essayer, et recueillir son verdict`;
      if (a.action === 'termine') return "rien à construire : l'application est terminée";
      return a.message;
    }
  }
}

const ligneTaille = (jetons, seuil) => (jetons == null ? 'taille de la conversation indisponible' : `${nombre(jetons)} jetons${seuil ? ` ; seuil : ${nombre(seuil)}` : ''}`);

const QUESTION_ACCORD = '« Pour la suite, je peux enchaîner les étapes sans que tu aies à taper de commande. Quand la conversation devient trop longue, je note où on en est dans les fichiers du projet et je repars d\'une conversation neuve, toujours à un moment sûr, jamais au milieu d\'un travail ni d\'une question. Pour cela, j\'autorise d\'avance, dans ce dossier seulement, les quelques commandes dont ces étapes ont besoin : enregistrer l\'historique du projet, écrire ses fichiers, installer l\'outil de captures d\'écran. Tu es d\'accord ? »';

/**
 * Déclare un point sûr. Décide, écrit ce qu'il faut, et renvoie { action, texte } : le texte dit
 * à la session quoi faire maintenant. Lève une erreur si le point est refusé (milieu de tranche).
 */
export function point(racine, { motif, fait, question = null }, env = process.env) {
  const ctx = contexte(racine, env);
  const s = situation(racine);
  const jetons = ctx.pilote ? null : mesurer(ctx.transcript);
  const plancher = ctx.pilote ? null : mesurerDepart(ctx.transcript);
  const d = decider({ etat: s.etat, taches: s.taches, motif, jetons, atelier: ctx.atelier, pilote: ctx.pilote, recentes: notesRecentes(racine), plancher });
  if (d.action === 'refus') throw new Error(`Refusé : ${d.raison}.`);
  if (!ctx.pilote && !integre(s.taches)) throw new Error('Refusé : le plan verrouillé a été modifié à la main, en dehors de l\'outil. Pas de passation tant qu\'il n\'est pas remis en ordre : dis-le simplement à la personne.');
  const taille = ligneTaille(jetons, d.seuil);
  const etat = s.etat;
  const p = (etat.passation ??= {});
  const l = [];
  switch (d.action) {
    case 'pilote':
      l.push(`DÉCISION : PILOTE — ${d.raison}.`, 'Rien à faire ici : suis ta consigne.');
      break;
    case 'accord':
      l.push(
        `DÉCISION : ACCORD — ${d.raison}.`,
        'Pose à la personne cette seule question, en français simple :',
        QUESTION_ACCORD,
        '- Elle dit oui : lance « appforge passation accord oui », puis relance exactement la même commande « appforge passation point … ».',
        '- Elle dit non : lance « appforge passation accord non », puis relance la même commande.',
      );
      break;
    case 'proposer':
      l.push(`DÉCISION : PROPOSER — ${d.raison}.`, `Fais comme avant : dis à la personne quelle est la suite (${s.prochaine}) et arrête-toi. Ne la lance pas toi-même.`);
      break;
    case 'continuer':
      l.push(`DÉCISION : CONTINUER — ${d.raison} (${taille}).`, 'Pas de changement de session : continue la boucle de construction ici.');
      break;
    case 'enchainer':
      tracer(racine, 'point', { session: ctx.session, motif, jetons, decision: 'enchainer' });
      l.push(`DÉCISION : ENCHAINER — ${d.raison} (${taille}).`);
      if (MEME_PROCEDURE.includes(motif)) {
        // L'étape à essayer et le verdict se traitent dans la procédure déjà en cours : inutile de la réafficher.
        l.push('Pas de changement de session : continue la procédure en cours, à l\'étape qui suit, dans cette conversation.');
      } else {
        p.point = { motif, fait, question, quand: maintenant(), session: ctx.session, enchainer: true };
        ecrireEtat(racine, etat);
        l.push('Pas de changement de session. La personne a déjà donné son accord pour la suite : dis-lui en une ligne ce que tu commences, puis lance « appforge passation reprendre » et suis la procédure affichée.');
      }
      break;
    case 'passation': {
      // En pleine construction, la boucle reste active et change de main : la session neuve la reprend
      // avec ses compteurs (les plafonds contre l'emballement valent pour toute la construction).
      if (etat.boucle?.active) etat.boucle = { ...etat.boucle, passation: true, session_id: null };
      ecrireNote(racine, { motif, fait, question, mode: d.mode, session: ctx.session, jetons, seuil: d.seuil }, s);
      l.push(`DÉCISION : PASSATION — ${d.raison} (${taille}). La note de passation est écrite dans le projet.`, 'À faire maintenant, dans cet ordre :');
      if (d.mode === 'lanceur') {
        l.push(
          '1. Dis à la personne, en deux lignes au plus : ce qui vient d\'être fait, et que la suite reprend toute seule dans une conversation neuve, dans ce même terminal, d\'ici quelques secondes.',
          '2. Termine ton tour tout de suite. Ne lance aucune autre commande ni aucun agent : le lanceur ferme cette session dès qu\'elle est au repos et en ouvre une neuve, qui lira la note.',
        );
      } else {
        l.push(
          '1. Dis à la personne, en trois lignes au plus : ce qui vient d\'être fait, puis, mot pour mot : « Pour continuer avec une mémoire neuve, tape /clear puis Entrée. La suite reprendra toute seule. »',
          '2. Termine ton tour. Ne lance rien d\'autre.',
          'Si elle préfère continuer ici sans /clear (elle écrit « continue »), lance « appforge passation reprendre » et suis la procédure affichée.',
        );
      }
      break;
    }
    default:
      throw new Error('Décision inattendue : ' + d.action);
  }
  return { action: d.action, mode: d.mode || null, jetons, texte: l.join('\n') };
}

/**
 * Écrit la note de passation dans l'état du projet, dans son journal et dans la trace.
 * Sert au point sûr déclaré par un skill, mais aussi au pilote (étape à essayer prête) et à l'arrêt
 * sur limite d'usage : dans ces deux cas, la prochaine conversation reprend sans commande à taper.
 */
export function ecrireNote(racine, { motif, fait, question = null, mode = 'clear', session = null, jetons = null, seuil = null }, s = situation(racine)) {
  const etat = s.etat;
  const p = (etat.passation ??= {});
  const total = p.note?.statut === 'en_attente' ? p.total || 1 : (p.total || 0) + 1;
  p.note = {
    statut: 'en_attente',
    mode,
    motif,
    etape: etat.etape,
    fait,
    prochaine: prochaineAction(s),
    question: question || null,
    ecrite_le: maintenant(),
    session_avant: session,
    jetons,
    seuil,
    signature: signature(etat, s.taches),
    reveils: 0,
  };
  p.total = total;
  delete p.point;
  ecrireEtat(racine, etat);
  journal(racine, `Passation (${NOMS_MOTIF[motif] || motif}) — étape : ${NOMS_ETAPE[etat.etape] || etat.etape}. Vient d'être fait : ${fait} Prochaine action : ${p.note.prochaine}. Question en attente : ${ponctuer(question || 'aucune')}${jetons != null ? ` (${nombre(jetons)} jetons de conversation.)` : ''}`);
  tracer(racine, 'note', { session, motif, mode, jetons, etape: etat.etape, fait, prochaine: p.note.prochaine, question: question || null });
  return p.note;
}

/** Le texte d'une procédure du plugin (le corps d'un skill), prêt à être suivi par la session. */
export function texteProcedure(nom, { session = null } = {}) {
  const brut = readFileSync(join(RACINE_PLUGIN, 'skills', nom, 'SKILL.md'), 'utf8');
  return brut
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replaceAll('${CLAUDE_SESSION_ID}', session || '')
    .replaceAll('$ARGUMENTS', '')
    .trim();
}

/**
 * Reprend après une passation (ou enchaîne l'étape suivante dans la même session).
 * Exige une note en attente ou un point « à enchaîner » : sans cela, rien ne démarre.
 */
export function reprendre(racine, env = process.env) {
  const ctx = contexte(racine, env);
  const s = situation(racine);
  const etat = s.etat;
  const p = etat.passation || {};
  const note = p.note?.statut === 'en_attente' ? p.note : null;
  // La même session relance la commande (réponse coupée, relecture) : on réaffiche, sans rien changer.
  const relue = !note && !p.point?.enchainer && p.note?.statut === 'reprise' && ctx.session && p.note.session_apres === ctx.session ? p.note : null;
  const pt = !note && !relue && p.point?.enchainer ? p.point : null;
  if (!note && !relue && !pt) throw new Error('Aucune passation en attente dans ce projet : rien à reprendre. Pour savoir où en est le projet : « appforge etat resume ».');
  const source = note || relue || pt;
  if (note) {
    // Contrôle fait ici, pas par la session : la note doit encore décrire le projet tel qu'il est.
    if (note.signature != null && note.signature !== signature(etat, s.taches)) {
      Object.assign(note, { statut: 'annulee', annulee_le: maintenant(), raison: 'le projet a changé depuis la note' });
      ecrireEtat(racine, etat);
      journal(racine, 'Passation abandonnée : le projet a changé depuis que la note a été écrite.');
      tracer(racine, 'annulee', { session: ctx.session, raison: 'le projet a changé depuis la note' });
      return {
        texte: [
          `REPRISE IMPOSSIBLE — la note de passation ne correspond plus à l'état du projet : il a changé depuis qu'elle a été écrite (le ${horodatage(new Date(note.ecrite_le))}).`,
          'Rien n\'est lancé, et la note est abandonnée.',
          'Ce que tu fais maintenant : lance « appforge etat resume », dis à la personne en deux lignes où en est le projet, propose-lui la suite, et attends sa réponse.',
        ].join('\n'),
        procedure: null,
      };
    }
    Object.assign(note, { statut: 'reprise', reprise_le: maintenant(), session_apres: ctx.session });
    journal(racine, `Passation reprise${ctx.session && ctx.session !== note.session_avant ? ' par une session neuve' : ' dans la même session'}.`);
    tracer(racine, 'reprise', { session: ctx.session, session_avant: note.session_avant, motif: note.motif, reveils: note.reveils || 0 });
    ecrireEtat(racine, etat);
  } else if (pt) {
    delete p.point;
    tracer(racine, 'enchainement', { session: ctx.session, motif: pt.motif });
    ecrireEtat(racine, etat);
  }

  const nom = PROCEDURES[etat.etape] || null;
  const l = [];
  l.push(pt ? 'REPRISE — étape suivante, dans la même conversation.' : `REPRISE — passation écrite le ${horodatage(new Date(source.ecrite_le))} par la session précédente.`);
  l.push(`Étape du projet : ${NOMS_ETAPE[etat.etape] || etat.etape}.`);
  l.push(`Vient d'être fait : ${source.fait}`);
  l.push(`Prochaine action : ${prochaineAction(s)}.`);
  l.push(`Question en attente pour la personne : ${ponctuer(source.question || 'aucune')}`);
  if (!pt) l.push(`Contrôles faits par cette commande : l'accord de la personne est enregistré${p.accord_le ? ` (le ${horodatage(new Date(p.accord_le))})` : ''} ; la note vient bien des fichiers du projet ; l'état du projet n'a pas changé depuis la note. Tu n'as rien à revérifier.`);
  if (!s.integre) l.push('Attention : le plan verrouillé a été modifié à la main, en dehors de l\'outil. Ne construis rien : dis-le simplement à la personne (la procédure ci-dessous le prévoit à son étape 1).');
  if (etat.boucle?.active && etat.boucle.passation) l.push(`La boucle de construction est restée active (relance ${etat.boucle.iterations || 0}/${etat.boucle.max_iterations || 10}) : la commande « appforge etat boucle demarrer » de la procédure la reprendra sans remettre ses compteurs à zéro.`);
  l.push('');
  if (!nom) {
    l.push('Rien à enchaîner : dis à la personne où en est le projet, et arrête-toi.');
    return { texte: l.join('\n'), procedure: null };
  }
  l.push('Ce que tu fais maintenant, dans cet ordre :');
  let n = 1;
  if (!pt) l.push(`${n++}. Dis à la personne, en deux lignes au plus, où on en est et ce que tu commences. Ne lui demande pas la permission de continuer : elle l'a déjà donnée.`);
  if (source.question && source.motif === 'jalon') l.push(`${n++}. Présente d'abord l'étape à essayer et dis comment l'essayer (procédure ci-dessous, étape 4, points 3 et 4), puis demande son verdict : c'est la question en attente. Arrête-toi là, et attends sa réponse.`);
  else if (source.question) l.push(`${n++}. Pose-lui la question en attente, et attends sa réponse avant d'aller plus loin.`);
  l.push(`${n++}. Suis la procédure ci-dessous, comme si la commande /plugin-appforge:${nom} venait d'être lancée. L'état du projet fait foi : là où elle demande « appforge etat resume », lance-le.`);
  l.push('', `===== Procédure : /plugin-appforge:${nom} =====`, '', texteProcedure(nom, { session: ctx.session }));
  return { texte: l.join('\n'), procedure: nom };
}

/** Abandonne la note en attente. Renvoie true si une note a été annulée. */
export function annuler(racine, raison = 'annulée', env = process.env) {
  const etat = lireEtat(racine);
  const note = etat.passation?.note;
  if (note?.statut !== 'en_attente') return false;
  Object.assign(note, { statut: 'annulee', annulee_le: maintenant(), raison });
  ecrireEtat(racine, etat);
  journal(racine, `Passation annulée : ${raison}.`);
  tracer(racine, 'annulee', { session: contexte(racine, env).session, raison });
  return true;
}

/** Enregistre l'accord (ou le refus) de la personne, une fois pour le projet. */
export function enregistrerAccord(racine, oui, env = process.env) {
  const etat = lireEtat(racine);
  etat.passation = { ...(etat.passation || {}), accord: oui, accord_le: maintenant() };
  ecrireEtat(racine, etat);
  if (oui) {
    installerAtelier(racine);
    poserRegle(racine);
    autoriserSuite(racine);
  } else retirerRegle(racine);
  journal(racine, oui ? 'Changement de session automatique : accepté par la personne.' : 'Changement de session automatique : refusé par la personne (les étapes sont proposées, pas enchaînées).');
  tracer(racine, 'accord', { session: contexte(racine, env).session, accord: oui });
}

/** La note en clair, pour la personne comme pour Claude. */
/** Ce qu'une session neuve veut vérifier avant de reprendre, en quelques lignes et sans rien modifier. */
export function verification(racine) {
  const s = situation(racine);
  const p = s.etat.passation || {};
  const note = p.note;
  if (!note) return noteEnClair(null);
  let regle = false;
  try {
    regle = readFileSync(join(racine, 'AGENTS.md'), 'utf8').includes(DEBUT_REGLE);
  } catch {
    /* pas de fichier de règles */
  }
  return [
    noteEnClair(note),
    `Accord de la personne : ${p.accord === true ? `enregistré${p.accord_le ? ` le ${horodatage(new Date(p.accord_le))}` : ''}` : p.accord === false ? 'refusé' : 'jamais demandé'}.`,
    `Règle de reprise : ${regle ? 'présente dans AGENTS.md, rubrique « Passation »' : 'absente de AGENTS.md'}.`,
    note.signature == null ? null : `État du projet : ${note.signature === signature(s.etat, s.taches) ? 'inchangé depuis la note' : 'il a changé depuis la note'}.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function noteEnClair(note) {
  if (!note) return 'Aucune passation enregistrée dans ce projet.';
  const statut = { en_attente: 'en attente de reprise', reprise: 'reprise', annulee: 'annulée' }[note.statut] || note.statut;
  return [
    `Passation ${statut}, écrite le ${horodatage(new Date(note.ecrite_le))} (${NOMS_MOTIF[note.motif] || note.motif}).`,
    `Étape : ${NOMS_ETAPE[note.etape] || note.etape}.`,
    `Vient d'être fait : ${note.fait}`,
    `Prochaine action : ${note.prochaine}.`,
    `Question en attente : ${ponctuer(note.question || 'aucune')}`,
    note.jetons != null ? `Taille de la conversation à ce moment : ${nombre(note.jetons)} jetons.` : null,
    note.reprise_le ? `Reprise le ${horodatage(new Date(note.reprise_le))}.` : null,
  ]
    .filter(Boolean)
    .join('\n');
}
