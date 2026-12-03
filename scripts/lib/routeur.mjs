// Routeur de modèle et d'effort : une table de règles, pas une devinette.
// Chaque session du plugin reçoit le modèle et l'effort adaptés à son rôle, à la taille de la tranche
// et au numéro d'essai. Gratuit, prévisible, testable.
// Les noms de modèle sont les alias de Claude Code (haiku, sonnet, opus) ; null = celui de la conversation.

export const PROFILS = ['econome', 'equilibre', 'qualite'];
export const NOMS_PROFIL = { econome: 'économe', equilibre: 'équilibré', qualite: 'qualité maximale' };
const ROLES = ['developpeur', 'evaluateur', 'redacteur', 'analyste'];

/**
 * @param {{role: string, complexite?: number, essai?: number, profil?: string, meilleurAutorise?: boolean, meilleurModele?: string}} p
 * @returns {{modele: string|null, effort: string|null, raison: string}}
 */
export function choisir({ role, complexite = 3, essai = 1, profil = 'equilibre', meilleurAutorise = false, meilleurModele = null }) {
  if (!ROLES.includes(role)) throw new Error(`Rôle inconnu : ${role} (attendu : ${ROLES.join(', ')})`);
  if (!PROFILS.includes(profil)) profil = 'equilibre';
  const gros = complexite >= 4;

  if (role === 'developpeur') {
    // Les essais après un échec montent toujours en moyens, quel que soit le profil (décision D-31).
    if (essai >= 3) return meilleurAutorise ? { modele: meilleurModele, effort: 'high', raison: 'dernier essai : meilleur modèle autorisé' } : { modele: 'opus', effort: 'high', raison: 'dernier essai : modèle fort, réflexion poussée' };
    if (essai === 2) return { modele: profil === 'qualite' ? null : 'opus', effort: 'high', raison: 'deuxième essai : modèle fort, réflexion poussée' };
    if (profil === 'qualite') return { modele: null, effort: null, raison: 'profil qualité : modèle de la conversation' };
    if (profil === 'econome') return gros ? { modele: 'sonnet', effort: 'high', raison: 'tranche assez grosse, profil économe : modèle intermédiaire, réflexion poussée' } : { modele: 'sonnet', effort: 'medium', raison: 'petite tranche' };
    return gros ? { modele: 'opus', effort: 'medium', raison: 'tranche assez grosse' } : { modele: 'sonnet', effort: 'medium', raison: 'petite tranche' };
  }
  if (role === 'evaluateur') {
    // Le juge ne descend jamais bas : c'est lui qui garantit qu'une tranche validée marche vraiment.
    if (profil === 'qualite') return { modele: null, effort: 'high', raison: 'profil qualité' };
    if (profil === 'econome' && !gros && essai === 1) return { modele: 'sonnet', effort: 'high', raison: 'petite tranche, profil économe' };
    return { modele: 'opus', effort: 'medium', raison: 'le juge reste sur un modèle fort' };
  }
  // rédacteur, analyste : lecture et rédaction
  if (profil === 'qualite') return { modele: null, effort: null, raison: 'profil qualité' };
  return { modele: profil === 'econome' && role === 'analyste' ? 'haiku' : 'sonnet', effort: 'medium', raison: 'lecture et rédaction' };
}

/** Moyens pour une tranche donnée, d'après l'état du projet. */
export function moyensPour(tranche, essai, etat) {
  const commun = { complexite: tranche?.complexite ?? 3, essai, profil: etat?.plan?.profil || 'equilibre', meilleurAutorise: etat?.plan?.meilleur_modele_autorise === true, meilleurModele: etat?.plan?.meilleur_modele || null };
  // Un modèle imposé pour tout le projet (plan.modele) l'emporte sur la table, sauf pour les essais de rattrapage.
  const impose = etat?.plan?.modele;
  const dev = choisir({ role: 'developpeur', ...commun });
  const juge = choisir({ role: 'evaluateur', ...commun });
  if (impose && essai === 1) {
    dev.modele = impose;
    juge.modele = impose;
    dev.raison = juge.raison = 'modèle imposé pour le projet (plan.modele)';
  }
  return { profil: commun.profil, developpeur: dev, evaluateur: juge };
}
