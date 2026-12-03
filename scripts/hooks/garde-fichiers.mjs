#!/usr/bin/env node
// PreToolUse (Edit, Write, Bash…) : protège ce qui ne doit pas être modifié directement.
//  - projet/taches.json : uniquement par « appforge taches » (un statut « validée » doit vouloir dire « prouvé »)
//  - .env : rempli par l'utilisateur, jamais lu ni écrit par Claude
//  - projet/evaluations/ : écrit par l'agent évaluateur seulement ; et l'évaluateur n'écrit rien d'autre
import { relative, resolve, sep } from 'node:path';
import { executer } from './commun.mjs';
import { lireTaches } from '../lib/projet.mjs';

const refuser = (raison) => {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: raison } }));
  process.exit(0);
};
const estEnv = (rel) => /(^|\/)\.env(\.(local|production|development|test))?$/.test(rel);

/** Décision pour un fichier. Renvoie une raison de refus, ou null. Exportée pour les tests. */
export function refusFichier(rel, agent) {
  const estEvaluateur = /(^|:)evaluateur$/.test(agent || '');
  const estRedacteur = /(^|:)redacteur$/.test(agent || '');
  if (rel === 'projet/taches.json') return "projet/taches.json ne se modifie pas directement : utilise « appforge taches … » (demarrer, valider, echec, bloquer, ajouter). C'est ce qui garantit qu'une tranche validée est réellement prouvée.";
  if (estEnv(rel)) return 'Le fichier .env contient les secrets de l\'utilisateur : Claude ne le lit pas et ne l\'écrit pas. Décris la variable attendue dans .env.example et demande à l\'utilisateur de la remplir.';
  if (rel.startsWith('projet/evaluations/')) return estEvaluateur ? null : 'Les rapports de projet/evaluations/ sont écrits uniquement par l\'agent évaluateur (plugin-appforge:evaluateur) : celui qui construit ne se note pas lui-même.';
  if (estEvaluateur) return 'L\'évaluateur ne modifie pas le code ni les documents : il écrit seulement dans projet/evaluations/. Décris le problème dans ton rapport.';
  if (estRedacteur && !rel.startsWith('docs/comprendre/') && !/(^|\/)feature\.json$/.test(rel)) return 'Le rédacteur écrit seulement dans docs/comprendre/ et dans les textes des fichiers feature.json.';
  return null;
}

/** Décision pour une commande de terminal. Heuristique : c'est un second filet, pas une frontière. */
export function refusCommande(commande, agent) {
  const c = commande || '';
  if (/(^|[\s;&|("'=])(appforge)\s/.test(c) && !/[>]|\btee\b/.test(c) && !/taches\.json|\.env\b/.test(c)) return null;
  if (/projet\/taches\.json|(^|[\s"'/])taches\.json/.test(c) && /(>|\btee\b|\bsed\s+(-[a-zA-Z]*i|--in-place)|\bmv\b|\bcp\b|\brm\b|\btruncate\b|\bpython3?\b|\bnode\b|\bperl\b|\bjq\b.*>|\bdd\b)/.test(c)) {
    return "projet/taches.json ne se modifie pas par une commande : utilise « appforge taches … ».";
  }
  const sansExemple = c.replace(/\.env\.example/g, '');
  if (/(^|[\s"'/=<(])\.env(\.(local|production|development|test))?($|[\s"';|&)>])/.test(sansExemple) && !/^\s*(git\s+(status|check-ignore|ls-files)|ls\b|test\s+-[ef]|\[\s+-[ef])/.test(c)) {
    return 'Le fichier .env contient les secrets de l\'utilisateur : aucune commande ne doit le lire ni le modifier. Seule exception : vérifier son existence (ls, test -f).';
  }
  if (!/(^|:)evaluateur$/.test(agent || '') && /projet\/evaluations\/[^\s"']*\.md/.test(c) && /(>|\btee\b|\bsed\s+-i|\bmv\b|\bcp\b)/.test(c)) {
    return 'Les rapports de projet/evaluations/ sont écrits uniquement par l\'agent évaluateur.';
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  executer((entree, racine) => {
    const outil = entree.tool_name || '';
    const donnees = entree.tool_input || {};
    const agent = entree.agent_type || '';
    // Tant que le plan n'est pas verrouillé, taches.json s'écrit librement (c'est /plugin-appforge:planifier qui le rédige).
    let verrouille = true;
    try {
      verrouille = lireTaches(racine).verrouille === true;
    } catch {
      /* fichier illisible : on protège */
    }
    const planLibre = (raison) => (!verrouille && raison && raison.includes('taches.json') ? null : raison);
    if (outil === 'Bash') {
      const raison = planLibre(refusCommande(donnees.command, agent));
      if (raison) refuser(raison);
      return;
    }
    const chemin = donnees.file_path || donnees.notebook_path || donnees.path;
    if (!chemin) return;
    const absolu = resolve(entree.cwd || racine, chemin);
    if (absolu !== racine && !absolu.startsWith(racine + sep)) return; // hors du projet : pas notre affaire
    const raison = planLibre(refusFichier(relative(racine, absolu).split(sep).join('/'), agent));
    if (raison) refuser(raison);
  });
}
