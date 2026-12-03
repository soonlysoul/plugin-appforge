// Logique des tranches : fonctions pures, testables sans disque.
import { createHash } from 'node:crypto';

export const TYPES = ['socle', 'fonctionnalite', 'retouche', 'humain'];
export const STATUTS = ['a_faire', 'en_cours', 'validee', 'bloquee'];
export const TYPES_ECHEC = ['code', 'environnement', 'secret', 'decision'];
export const MAX_ESSAIS = 3;
export const COMPLEXITE_MAX = 6;

const CHAMPS_VERROUILLES = ['id', 'titre', 'type', 'preuve', 'depense', 'jalon', 'exigences', 'ecrans', 'dependances', 'complexite', 'criteres'];

/** Empreinte de tout ce qui ne doit plus changer après le verrouillage du plan. */
export function empreinte(taches) {
  const fige = {
    jalons: (taches.jalons || []).map((j) => ({ n: j.n, nom: j.nom })),
    tranches: (taches.tranches || []).map((t) => Object.fromEntries(CHAMPS_VERROUILLES.map((c) => [c, t[c] ?? null]))),
  };
  return createHash('sha256').update(JSON.stringify(fige)).digest('hex').slice(0, 16);
}

export function integre(taches) {
  return !taches.verrouille || taches.empreinte === empreinte(taches);
}

/** Vérifie la forme du plan. Renvoie la liste des problèmes (vide = tout va bien). */
export function verifierPlan(taches) {
  const pb = [];
  const jalons = taches.jalons || [];
  const tranches = taches.tranches || [];
  if (jalons.length === 0) pb.push('Aucun jalon défini.');
  if (tranches.length === 0) pb.push('Aucune tranche définie.');
  const numeros = new Set();
  for (const j of jalons) {
    if (!Number.isInteger(j.n) || j.n < 1) pb.push(`Jalon sans numéro valide : ${JSON.stringify(j.n)}`);
    if (numeros.has(j.n)) pb.push(`Jalon ${j.n} défini deux fois.`);
    numeros.add(j.n);
    if (!j.nom) pb.push(`Jalon ${j.n} sans nom.`);
  }
  const ids = new Set();
  for (const t of tranches) {
    const ou = `Tranche ${t.id || '(sans id)'}`;
    if (!/^T-\d{2,}$/.test(t.id || '')) pb.push(`${ou} : identifiant attendu sous la forme T-01.`);
    if (ids.has(t.id)) pb.push(`${ou} : identifiant utilisé deux fois.`);
    ids.add(t.id);
    if (!t.titre) pb.push(`${ou} : titre manquant.`);
    if (!TYPES.includes(t.type)) pb.push(`${ou} : type « ${t.type} » inconnu (attendu : ${TYPES.join(', ')}).`);
    if (t.type !== 'humain' && (typeof t.preuve !== 'string' || !t.preuve.trim())) pb.push(`${ou} : preuve manquante (la commande qui prouve que la tranche marche).`);
    if (typeof t.depense !== 'string' || !t.depense.trim()) pb.push(`${ou} : champ « depense » manquant (écrire « aucune » s'il n'y a pas de coût).`);
    if (!numeros.has(t.jalon)) pb.push(`${ou} : jalon ${t.jalon} inexistant.`);
    for (const c of ['exigences', 'ecrans', 'dependances', 'criteres']) if (!Array.isArray(t[c])) pb.push(`${ou} : « ${c} » doit être une liste.`);
    if (Array.isArray(t.criteres) && t.criteres.length === 0) pb.push(`${ou} : aucun critère d'acceptation.`);
    if (!Number.isInteger(t.complexite) || t.complexite < 1 || t.complexite > 10) pb.push(`${ou} : complexité attendue entre 1 et 10.`);
    else if (t.complexite > COMPLEXITE_MAX) pb.push(`${ou} : complexité ${t.complexite} trop élevée, à redécouper en tranches plus petites (maximum ${COMPLEXITE_MAX}).`);
  }
  const parId = new Map(tranches.map((t) => [t.id, t]));
  for (const t of tranches) {
    for (const d of t.dependances || []) {
      const dep = parId.get(d);
      if (!dep) pb.push(`Tranche ${t.id} : dépend de ${d}, qui n'existe pas.`);
      else if (dep.jalon > t.jalon) pb.push(`Tranche ${t.id} : dépend de ${d}, prévue dans un jalon plus tardif.`);
    }
  }
  const cycle = trouverCycle(tranches);
  if (cycle) pb.push(`Dépendances en boucle : ${cycle.join(' → ')}.`);
  return pb;
}

export function trouverCycle(tranches) {
  const parId = new Map(tranches.map((t) => [t.id, t]));
  const etat = new Map(); // 1 = en cours de visite, 2 = terminé
  const pile = [];
  const visiter = (id) => {
    if (etat.get(id) === 2) return null;
    if (etat.get(id) === 1) return [...pile.slice(pile.indexOf(id)), id];
    etat.set(id, 1);
    pile.push(id);
    for (const d of parId.get(id)?.dependances || []) {
      if (!parId.has(d)) continue;
      const c = visiter(d);
      if (c) return c;
    }
    pile.pop();
    etat.set(id, 2);
    return null;
  };
  for (const t of tranches) {
    const c = visiter(t.id);
    if (c) return c;
  }
  return null;
}

export function jalonCourant(taches) {
  return [...(taches.jalons || [])].sort((a, b) => a.n - b.n).find((j) => j.statut !== 'valide') || null;
}

const besoinAccord = (t) => (t.depense || 'aucune').trim().toLowerCase() !== 'aucune' && !t.accord_depense;

/**
 * Que faire maintenant ? Renvoie { action, ... } :
 *  tranche  → une tranche à construire
 *  humain   → une tranche attend l'utilisateur (action manuelle ou dépense à accepter)
 *  jalon    → toutes les tranches du jalon sont validées : démonstration à l'utilisateur
 *  bloque   → plus rien de faisable dans ce jalon
 *  termine  → tous les jalons sont validés
 *  plan     → le plan n'est pas encore verrouillé
 */
export function suivante(taches) {
  if (!taches.verrouille) return { action: 'plan', message: "Le plan n'est pas encore verrouillé." };
  const jalon = jalonCourant(taches);
  if (!jalon) return { action: 'termine', message: 'Tous les jalons sont validés.' };
  const duJalon = taches.tranches.filter((t) => t.jalon === jalon.n);
  if (duJalon.every((t) => t.statut === 'validee')) {
    return { action: 'jalon', jalon, message: `Jalon ${jalon.n} « ${jalon.nom} » atteint : à faire essayer à l'utilisateur.` };
  }
  const validee = (id) => taches.tranches.find((t) => t.id === id)?.statut === 'validee';
  const faisable = (t) => (t.dependances || []).every(validee);
  const candidates = [
    ...duJalon.filter((t) => t.statut === 'en_cours'),
    // Une retouche demandée par l'utilisateur passe avant la suite du plan : il attend de la voir.
    ...duJalon.filter((t) => t.statut === 'a_faire' && t.type === 'retouche' && faisable(t)),
    ...duJalon.filter((t) => t.statut === 'a_faire' && t.type !== 'retouche' && faisable(t)),
  ];
  const automatique = candidates.find((t) => t.type !== 'humain' && !besoinAccord(t));
  if (automatique) return { action: 'tranche', jalon, tranche: automatique, palier: palier(automatique.statut === 'en_cours' && automatique.essai_ouvert ? automatique.essais : (automatique.essais || 0) + 1) };
  const attente = candidates[0];
  if (attente) {
    const raison = attente.type === 'humain' ? 'action à faire par l\'utilisateur' : `dépense à accepter : ${attente.depense}`;
    return { action: 'humain', jalon, tranche: attente, message: `La tranche ${attente.id} « ${attente.titre} » attend l'utilisateur (${raison}).` };
  }
  const bloquees = duJalon.filter((t) => t.statut === 'bloquee');
  return {
    action: 'bloque',
    jalon,
    bloquees: bloquees.map((t) => t.id),
    message: `Plus aucune tranche faisable dans le jalon ${jalon.n} : ${bloquees.map((t) => t.id).join(', ') || 'dépendances non satisfaites'} bloque le reste.`,
  };
}

/** Moyens à engager selon le numéro d'essai (décision D-31). */
export function palier(essai) {
  if (essai <= 1) return { essai: 1, effort: 'normal', contexte_neuf: false, renfort: false, consigne: 'Essai normal.' };
  if (essai === 2) return { essai: 2, effort: 'monte', contexte_neuf: false, renfort: false, consigne: "Deuxième essai : écrire d'abord un diagnostic de l'échec précédent, puis réfléchir davantage (effort monté d'un cran)." };
  return { essai, effort: 'eleve', contexte_neuf: true, renfort: true, consigne: 'Dernier essai : contexte neuf (agent developpeur-renfort), meilleur modèle si l\'utilisateur l\'a autorisé.' };
}

/**
 * Décide de la suite après un échec (décisions D-08, D-31, D-32).
 * Un échec qui ne vient pas du code (outil absent, secret manquant, décision humaine) bloque tout de suite.
 */
export function suiteApresEchec(tranche, typeEchec) {
  if (!TYPES_ECHEC.includes(typeEchec)) throw new Error(`Type d'échec inconnu : ${typeEchec} (attendu : ${TYPES_ECHEC.join(', ')})`);
  if (typeEchec !== 'code') return { suite: 'bloquee', raison: `échec de type « ${typeEchec} » : réessayer ne servirait à rien` };
  if ((tranche.essais || 0) >= MAX_ESSAIS) return { suite: 'bloquee', raison: `${MAX_ESSAIS} essais sans succès` };
  return { suite: 'reessayer', palier: palier((tranche.essais || 0) + 1) };
}

export function compter(taches) {
  const c = { total: 0, a_faire: 0, en_cours: 0, validee: 0, bloquee: 0 };
  for (const t of taches.tranches || []) {
    c.total++;
    c[t.statut] = (c[t.statut] || 0) + 1;
  }
  return c;
}

/** Empreinte de l'avancement : change dès qu'une tranche démarre, échoue, se bloque ou est validée. */
export function signatureAvancement(taches) {
  return (taches.tranches || []).map((t) => `${t.id}:${t.statut}:${t.essais || 0}:${t.essai_ouvert ? 'o' : 'f'}:${(t.historique || []).length}`).join('|');
}
