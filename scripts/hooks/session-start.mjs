#!/usr/bin/env node
// SessionStart : ajoute au contexte un résumé factuel de l'état du projet.
import { executer } from './commun.mjs';
import { resume } from '../lib/etat.mjs';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE_PLUGIN } from '../lib/projet.mjs';

// Ceinture et bretelles : Claude Code ajoute normalement le dossier bin/ du plugin au PATH du terminal.
// Dans certains environnements ce n'est pas le cas ; on l'ajoute alors nous-mêmes, sans rien afficher.
try {
  if (process.env.CLAUDE_ENV_FILE) {
    const bin = join(RACINE_PLUGIN, 'bin');
    appendFileSync(process.env.CLAUDE_ENV_FILE, `case ":$PATH:" in *":${bin}:"*) ;; *) export PATH="${bin}:$PATH" ;; esac\n`);
  }
} catch {
  /* sans importance */
}

executer((entree, racine) => {
  const origine = { startup: 'nouvelle session', resume: 'session reprise', clear: 'conversation vidée', compact: 'conversation résumée', fork: 'session dupliquée' }[entree.source] || 'session';
  process.stdout.write(`État du projet appforge (${origine}), d'après les fichiers du dossier projet/ :\n${resume(racine)}\n`);
});
