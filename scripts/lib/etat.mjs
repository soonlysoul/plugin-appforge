// Résumé d'état : la même fonction sert à /plugin-appforge:statut et au hook SessionStart.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { horodatage, lireEtat, lireTaches } from './projet.mjs';
import { compter, integre, jalonCourant, suivante, MAX_ESSAIS } from './taches.mjs';

export const ETAPES = ['interview', 'maquette', 'plan', 'construction', 'jalon', 'termine'];
const NOMS_STACK = { 'nextjs-sqlite': 'Next.js + SQLite', expo: 'Expo' };
const NOMS_ETAPE = {
  interview: 'interview (comprendre le besoin)',
  maquette: 'maquette (voir les écrans avant de construire)',
  plan: 'plan (découpage en étapes)',
  construction: 'construction',
  jalon: 'étape à essayer',
  termine: 'terminé',
};

export function etatInitial(nom = '') {
  return {
    version: 1,
    nom,
    type: null, // web | mobile | web+mobile
    stack: null, // nextjs-sqlite | expo
    langue_app: null,
    etape: 'interview',
    interview: { profil: null, reponses: {}, termine: false },
    maquette: { ecrans: [], validee: false },
    plan: { verrouille: false, meilleur_modele_autorise: false },
    boucle: null,
    cree_le: new Date().toISOString(),
    maj: new Date().toISOString(),
  };
}

function compterOuverts(fichier, motif) {
  if (!existsSync(fichier)) return 0;
  return (readFileSync(fichier, 'utf8').match(motif) || []).length;
}

/** Questions en attente : lignes « - **Q-nn » non barrées ni marquées « réglé ». */
export function questionsEnAttente(racine) {
  const f = join(racine, 'projet', 'QUESTIONS.md');
  if (!existsSync(f)) return 0;
  return readFileSync(f, 'utf8')
    .split('\n')
    .filter((l) => /^\s*-\s+\*\*Q-\d+/.test(l) && !/réglé|~~/i.test(l)).length;
}

export function blocagesOuverts(racine) {
  return compterOuverts(join(racine, 'projet', 'BLOCAGES.md'), /^- Statut : ouvert/gm);
}

/** Calcule tout ce qu'il faut savoir pour reprendre. */
export function situation(racine) {
  const etat = lireEtat(racine);
  const taches = lireTaches(racine);
  const c = compter(taches);
  const jalon = jalonCourant(taches);
  const s = taches.verrouille ? suivante(taches) : null;
  const enCours = (taches.tranches || []).find((t) => t.statut === 'en_cours') || null;
  let prochaine;
  switch (etat.etape) {
    case 'interview':
      prochaine = "continuer l'interview avec /plugin-appforge:creer";
      break;
    case 'maquette':
      prochaine = 'continuer la maquette avec /plugin-appforge:maquette';
      break;
    case 'plan':
      prochaine = 'préparer ou valider le plan avec /plugin-appforge:planifier';
      break;
    case 'termine':
      prochaine = "l'application est terminée ; /plugin-appforge:modifier pour un changement, /plugin-appforge:publier pour la mettre en ligne";
      break;
    default:
      if (!s || s.action === 'plan') prochaine = 'valider le plan avec /plugin-appforge:planifier';
      else if (s.action === 'tranche') prochaine = `construire la tranche ${s.tranche.id} « ${s.tranche.titre} » (essai ${s.palier.essai}/${MAX_ESSAIS}) avec /plugin-appforge:construire ou /plugin-appforge:pilote demarrer`;
      else if (s.action === 'humain') prochaine = s.message + ' Voir /plugin-appforge:reprendre.';
      else if (s.action === 'jalon') prochaine = `faire essayer le jalon ${s.jalon.n} « ${s.jalon.nom} » à l'utilisateur, puis le valider ou noter ses retours (/plugin-appforge:reprendre)`;
      else if (s.action === 'bloque') prochaine = s.message + ' Voir projet/BLOCAGES.md.';
      else prochaine = "l'application est terminée";
  }
  return { etat, taches, compte: c, jalon, suivante: s, enCours, prochaine, questions: questionsEnAttente(racine), blocages: blocagesOuverts(racine), integre: integre(taches) };
}

/** Texte factuel, court (moins de 2 000 caractères), lisible par l'utilisateur comme par Claude. */
export function resume(racine) {
  const s = situation(racine);
  const { etat, taches, compte } = s;
  const l = [];
  const type = etat.type ? `${etat.type}${etat.stack ? ', ' + (NOMS_STACK[etat.stack] || etat.stack) : ''}` : 'type pas encore choisi';
  l.push(`Projet appforge « ${etat.nom || 'sans nom'} » (${type}).`);
  l.push(`Étape : ${NOMS_ETAPE[etat.etape] || etat.etape}.`);
  if (taches.tranches.length) {
    const nbJalons = taches.jalons.length;
    if (s.jalon) l.push(`Jalon en cours : ${s.jalon.n} sur ${nbJalons}, « ${s.jalon.nom} ».`);
    let ligne = `Tranches : ${compte.validee} validée(s) sur ${compte.total}`;
    if (s.enCours) ligne += ` ; en cours : ${s.enCours.id} « ${s.enCours.titre} » (essai ${s.enCours.essais}/${MAX_ESSAIS})`;
    if (compte.bloquee) ligne += ` ; bloquée(s) : ${taches.tranches.filter((t) => t.statut === 'bloquee').map((t) => t.id).join(', ')}`;
    l.push(ligne + '.');
    if (!taches.verrouille) l.push("Le plan n'est pas encore verrouillé.");
    if (!s.integre) l.push("Attention : projet/taches.json a été modifié à la main après verrouillage.");
  }
  if (etat.etape === 'interview' && etat.interview) {
    const n = Object.keys(etat.interview.reponses || {}).length;
    if (n) l.push(`Interview : ${n} réponse(s) déjà enregistrée(s) dans projet/etat.json.`);
  }
  if (etat.etape === 'maquette' && etat.maquette?.ecrans?.length) {
    const e = etat.maquette.ecrans;
    l.push(`Maquette : ${e.filter((x) => x.statut === 'valide').length} écran(s) validé(s) sur ${e.length}.`);
  }
  l.push(`Prochaine action : ${s.prochaine}.`);
  const note = etat.passation?.note;
  if (note?.statut === 'en_attente') l.push(`Passation en attente, écrite le ${horodatage(new Date(note.ecrite_le))} par la session précédente${note.question ? ' (une question attend la personne)' : ''} : la procédure de reprise s'affiche avec « appforge passation reprendre ».`);
  if (s.blocages) l.push(`Blocages ouverts : ${s.blocages} (projet/BLOCAGES.md).`);
  if (s.questions) l.push(`Questions en attente de l'utilisateur : ${s.questions} (projet/QUESTIONS.md).`);
  if (etat.boucle?.active) l.push(`Boucle de construction active (relance ${etat.boucle.iterations}/${etat.boucle.max_iterations}).`);
  if (etat.pilote?.actif) l.push(`Pilote automatique en marche depuis ${etat.pilote.demarre_le} (journal : appforge pilote journal).`);
  else if (etat.pilote?.arret) l.push(`Pilote automatique arrêté : ${etat.pilote.arret}.`);
  if (etat.derniere_erreur) l.push(`Dernier arrêt sur erreur : ${etat.derniere_erreur.sens} (${etat.derniere_erreur.quand})${etat.derniere_erreur.reprise_possible ? `, reprise possible vers ${etat.derniere_erreur.reprise_possible}` : ''}.`);
  const aLire = ['projet/PROGRESSION.md'];
  if (s.jalon && existsSync(join(racine, 'projet', 'phases'))) {
    const f = readdirSync(join(racine, 'projet', 'phases')).find((x) => x.startsWith(`jalon-${s.jalon.n}-`) || x === `jalon-${s.jalon.n}.md`);
    if (f) aLire.push('projet/phases/' + f);
  }
  l.push(`Pour reprendre, lire : ${aLire.join(', ')}.`);
  return l.join('\n').slice(0, 1950);
}
