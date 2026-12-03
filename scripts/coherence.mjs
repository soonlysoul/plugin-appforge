#!/usr/bin/env node
// Vérifie que le plan couvre bien le besoin : chaque exigence indispensable a une tranche,
// chaque écran de la maquette est construit par une tranche, et les dépendances tiennent debout.
//   appforge coherence            texte lisible ; code 1 s'il y a au moins une erreur
//   appforge coherence --json     même contenu en JSON
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lireEtat, lireTaches, racineOuErreur } from './lib/projet.mjs';
import { lirePrdDuProjet } from './lib/prd.mjs';
import { verifierPlan } from './lib/taches.mjs';

/** Renvoie { erreurs: [], avertissements: [] }. Fonction pure sur des données déjà lues. */
export function verifierCoherence({ prd, taches, ecransMaquette = [], fichiersPhases = [] }) {
  const erreurs = [...prd.problemes.map((p) => 'PRD : ' + p), ...verifierPlan(taches)];
  const avertissements = [];
  const tranches = taches.tranches || [];
  const actives = prd.exigences.filter((e) => !e.abandonnee);
  const parId = new Map(prd.exigences.map((e) => [e.id, e]));

  // 1. Chaque exigence à construire est portée par au moins une tranche.
  for (const e of actives) {
    const portee = tranches.some((t) => (t.exigences || []).includes(e.id));
    if (e.priorite === 'indispensable' && !portee) erreurs.push(`Exigence ${e.id} « ${e.titre} » (indispensable) : aucune tranche ne la réalise.`);
    if (e.priorite === 'important' && !portee) avertissements.push(`Exigence ${e.id} « ${e.titre} » (important) : aucune tranche ne la réalise. La reporter explicitement ou ajouter une tranche.`);
  }
  // 2. Les tranches ne citent que des exigences qui existent et qui sont à construire.
  for (const t of tranches) {
    for (const id of t.exigences || []) {
      const e = parId.get(id);
      if (!e) erreurs.push(`Tranche ${t.id} : exigence ${id} absente du PRD.`);
      else if (e.abandonnee) erreurs.push(`Tranche ${t.id} : exigence ${id} abandonnée.`);
      else if (e.priorite === 'plus tard') avertissements.push(`Tranche ${t.id} : réalise ${id}, pourtant classée « plus tard ».`);
    }
    if (t.type === 'fonctionnalite' && (t.exigences || []).length === 0) avertissements.push(`Tranche ${t.id} « ${t.titre} » : fonctionnalité sans exigence associée.`);
  }
  // 3. Chaque écran (PRD et maquette) est construit par une tranche ; les tranches ne citent que des écrans connus.
  const ecransPrd = prd.ecrans.map((e) => e.id);
  const connus = new Set([...ecransPrd, ...ecransMaquette]);
  for (const id of connus) {
    if (!tranches.some((t) => (t.ecrans || []).includes(id))) erreurs.push(`Écran « ${id} » : aucune tranche ne le construit.`);
  }
  for (const id of ecransMaquette) if (!ecransPrd.includes(id)) avertissements.push(`Écran « ${id} » présent dans la maquette mais absent du tableau des écrans du PRD.`);
  for (const id of ecransPrd) if (ecransMaquette.length && !ecransMaquette.includes(id)) avertissements.push(`Écran « ${id} » du PRD absent de la maquette.`);
  for (const t of tranches) for (const id of t.ecrans || []) if (!connus.has(id)) erreurs.push(`Tranche ${t.id} : écran « ${id} » inconnu (ni dans le PRD ni dans la maquette).`);
  // 4. Forme d'ensemble.
  const jalons = [...(taches.jalons || [])].sort((a, b) => a.n - b.n);
  for (const j of jalons) if (!tranches.some((t) => t.jalon === j.n)) erreurs.push(`Jalon ${j.n} « ${j.nom} » : aucune tranche.`);
  if (jalons.length > 4) avertissements.push(`${jalons.length} jalons : au-delà de 4, les étapes à essayer deviennent trop petites.`);
  if (tranches.length && tranches[0].type !== 'socle') avertissements.push(`La première tranche (${tranches[0].id}) n'est pas de type « socle » : le projet doit d'abord démarrer et afficher un écran.`);
  const premier = jalons[0];
  if (premier) {
    const indispensablesJ1 = actives.filter((e) => e.priorite === 'indispensable' && tranches.some((t) => t.jalon === premier.n && (t.exigences || []).includes(e.id)));
    if (actives.some((e) => e.priorite === 'indispensable') && indispensablesJ1.length === 0) avertissements.push(`Le jalon 1 ne réalise aucune exigence indispensable : il ne donnera rien d'utile à essayer.`);
    if (!fichiersPhases.some((f) => f.startsWith(`jalon-${premier.n}-`) || f === `jalon-${premier.n}.md`) && jalons.find((j) => j.statut !== 'valide') === premier) avertissements.push(`projet/phases/jalon-${premier.n}-….md est absent : le détail du premier jalon doit être écrit avant de construire.`);
  }
  for (const t of tranches) if (t.type === 'fonctionnalite' && typeof t.preuve === 'string' && !/test|verif|playwright|maestro/i.test(t.preuve)) avertissements.push(`Tranche ${t.id} : la preuve « ${t.preuve} » ne ressemble pas à un test.`);
  return { erreurs, avertissements };
}

/** Écrans présents dans la maquette (data-ecran), en ignorant les états dérivés « xxx-vide », « xxx-erreur ». */
export function ecransDeLaMaquette(racine) {
  const f = join(racine, 'projet', 'maquette', 'index.html');
  if (!existsSync(f)) return [];
  const html = readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const ids = [...html.matchAll(/data-ecran="([^"]+)"/g)].map((m) => m[1]);
  return [...new Set(ids)];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const racine = racineOuErreur();
  const prd = lirePrdDuProjet(racine);
  const taches = lireTaches(racine);
  lireEtat(racine);
  const tous = ecransDeLaMaquette(racine);
  const idsPrd = new Set(prd.ecrans.map((e) => e.id));
  // Un état d'écran (liste-vide, liste-erreur) est couvert par la tranche de son écran de base.
  const ecransMaquette = tous.filter((id) => idsPrd.has(id) || ![...idsPrd].some((base) => id.startsWith(base + '-')));
  const dossierPhases = join(racine, 'projet', 'phases');
  const fichiersPhases = existsSync(dossierPhases) ? readdirSync(dossierPhases) : [];
  const r = verifierCoherence({ prd, taches, ecransMaquette, fichiersPhases });
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    if (r.erreurs.length) console.log(`Erreurs (${r.erreurs.length}) — à corriger avant de verrouiller le plan :\n` + r.erreurs.map((e) => '  - ' + e).join('\n'));
    if (r.avertissements.length) console.log(`Points d'attention (${r.avertissements.length}) :\n` + r.avertissements.map((e) => '  - ' + e).join('\n'));
    if (!r.erreurs.length && !r.avertissements.length) console.log(`Plan cohérent : ${prd.exigences.length} exigence(s), ${prd.ecrans.length} écran(s), ${taches.tranches.length} tranche(s).`);
    else if (!r.erreurs.length) console.log('Aucune erreur bloquante.');
  }
  process.exit(r.erreurs.length ? 1 : 0);
}
