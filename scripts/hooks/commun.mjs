// Outils communs aux hooks. Règle d'or : hors d'un projet appforge, un hook ne fait rien et ne dit rien.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { trouverRacine } from '../lib/projet.mjs';

export function lireEntree() {
  return new Promise((resolve) => {
    let donnees = '';
    if (process.stdin.isTTY) return resolve({});
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (d) => (donnees += d));
    process.stdin.on('end', () => {
      try {
        resolve(donnees.trim() ? JSON.parse(donnees) : {});
      } catch {
        resolve({});
      }
    });
    process.stdin.on('error', () => resolve({}));
  });
}

/** Racine du projet appforge concerné par ce hook, ou null. */
export function racineProjet(entree) {
  for (const d of [entree?.cwd, process.env.CLAUDE_PROJECT_DIR, process.cwd()]) {
    if (!d) continue;
    const r = trouverRacine(d);
    if (r && existsSync(join(r, 'projet', 'etat.json'))) return r;
  }
  return null;
}

/** Un hook ne doit jamais faire échouer la session : toute erreur imprévue = sortie silencieuse. */
export async function executer(fn) {
  try {
    const entree = await lireEntree();
    const racine = racineProjet(entree);
    if (!racine) process.exit(0);
    await fn(entree, racine);
    process.exit(0);
  } catch {
    process.exit(0);
  }
}
