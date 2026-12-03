#!/usr/bin/env node
// PreCompact : note un point de sauvegarde et indique au résumé ce qu'il faut garder.
import { executer } from './commun.mjs';
import { journal } from '../lib/projet.mjs';
import { situation } from '../lib/etat.mjs';

executer((entree, racine) => {
  const s = situation(racine);
  const ou = s.enCours ? `tranche ${s.enCours.id} en cours (essai ${s.enCours.essais})` : `étape « ${s.etat.etape} »`;
  journal(racine, `Point de sauvegarde avant résumé de la conversation : ${ou}.`);
  const lignes = [
    'Ce projet est conduit avec le plugin appforge ; son état complet est dans le dossier projet/.',
    `Garder dans le résumé : l'étape en cours (« ${s.etat.etape} »), ${s.enCours ? `la tranche en cours ${s.enCours.id} « ${s.enCours.titre} », ses critères, ce qui a déjà été essayé et ce qui reste à faire` : 'la dernière question posée à l\'utilisateur et sa réponse'}.`,
    "Garder aussi : les demandes de l'utilisateur non encore écrites dans un fichier, et les fichiers en cours de modification.",
    `Prochaine action connue : ${s.prochaine}.`,
  ];
  process.stdout.write(lignes.join('\n') + '\n');
});
