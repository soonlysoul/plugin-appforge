#!/usr/bin/env node
// SessionStart : ajoute au contexte un résumé factuel de l'état du projet.
import { executer } from './commun.mjs';
import { resume } from '../lib/etat.mjs';

executer((entree, racine) => {
  const origine = { startup: 'nouvelle session', resume: 'session reprise', clear: 'conversation vidée', compact: 'conversation résumée', fork: 'session dupliquée' }[entree.source] || 'session';
  process.stdout.write(`État du projet appforge (${origine}), d'après les fichiers du dossier projet/ :\n${resume(racine)}\n`);
});
