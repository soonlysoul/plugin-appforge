// Fonctions communes : trouver le projet, lire et écrire ses fichiers d'état.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE_PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MODELES = join(RACINE_PLUGIN, 'templates');

/** Remonte depuis `depart` jusqu'à trouver un dossier contenant projet/etat.json. */
export function trouverRacine(depart = process.cwd()) {
  let d = resolve(depart);
  for (;;) {
    if (existsSync(join(d, 'projet', 'etat.json'))) return d;
    const parent = dirname(d);
    if (parent === d) return null;
    d = parent;
  }
}

export function racineOuErreur(depart) {
  const r = trouverRacine(depart);
  if (!r) echouer("Ce dossier n'est pas un projet appforge (pas de fichier projet/etat.json). Commence par /plugin-appforge:creer.");
  return r;
}

export function echouer(message, code = 1) {
  console.error('Erreur : ' + message);
  process.exit(code);
}

export function lireJson(chemin, defaut) {
  if (!existsSync(chemin)) {
    if (defaut !== undefined) return defaut;
    throw new Error('Fichier introuvable : ' + chemin);
  }
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'));
  } catch (e) {
    throw new Error('Fichier illisible (JSON invalide) : ' + chemin + ' — ' + e.message);
  }
}

/** Écriture atomique : on écrit à côté puis on renomme, pour ne jamais laisser un fichier à moitié écrit. */
export function ecrireJson(chemin, valeur) {
  mkdirSync(dirname(chemin), { recursive: true });
  const tmp = chemin + '.tmp-' + process.pid;
  writeFileSync(tmp, JSON.stringify(valeur, null, 2) + '\n');
  renameSync(tmp, chemin);
}

export function maintenant() {
  return new Date().toISOString();
}

/** Date et heure locales courtes, pour les journaux lus par un humain. */
export function horodatage(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Ajoute une ligne au journal projet/PROGRESSION.md. */
export function journal(racine, ligne) {
  const f = join(racine, 'projet', 'PROGRESSION.md');
  if (!existsSync(f)) writeFileSync(f, '# Progression\n\n## Journal\n');
  appendFileSync(f, `- ${horodatage()} — ${ligne}\n`);
}

export const cheminEtat = (racine) => join(racine, 'projet', 'etat.json');
export const cheminTaches = (racine) => join(racine, 'projet', 'taches.json');

export function lireEtat(racine) {
  return lireJson(cheminEtat(racine));
}
export function ecrireEtat(racine, etat) {
  etat.maj = maintenant();
  ecrireJson(cheminEtat(racine), etat);
}
export function lireTaches(racine) {
  const taches = lireJson(cheminTaches(racine), { version: 1, verrouille: false, empreinte: null, jalons: [], tranches: [] });
  // Un plan fraîchement écrit n'a pas encore de statut : tout est « à faire ».
  for (const t of taches.tranches || []) {
    t.statut ??= 'a_faire';
    t.essais ??= 0;
  }
  for (const j of taches.jalons || []) j.statut ??= 'a_faire';
  return taches;
}

/** Analyse simple des arguments : --cle valeur, --drapeau, et arguments libres. */
export function analyserArgs(argv) {
  const options = {};
  const libres = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const cle = a.slice(2);
      const suivant = argv[i + 1];
      if (suivant === undefined || suivant.startsWith('--')) options[cle] = true;
      else {
        options[cle] = suivant;
        i++;
      }
    } else libres.push(a);
  }
  return { options, libres };
}
