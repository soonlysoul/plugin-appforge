#!/usr/bin/env node
// Écrit les autorisations du projet (.claude/settings.json) à partir du modèle du plugin.
//   appforge reglages apercu                        dit ce qui serait écrit, sans rien modifier
//   appforge reglages appliquer [--bac-a-sable auto|oui|non] [--domaines a.com,b.com]
//   appforge reglages verifier                      contrôle le fichier existant
// Les règles déjà présentes dans le projet sont conservées (fusion, sans doublon).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyserArgs, echouer, ecrireJson, journal, lireJson, MODELES, racineOuErreur } from './lib/projet.mjs';

export function bacASableDisponible(plateforme = process.platform) {
  if (plateforme === 'darwin') return { disponible: true, raison: 'intégré à macOS' };
  if (plateforme !== 'linux') return { disponible: false, raison: 'non disponible sur ce système' };
  const manque = ['bwrap', 'socat'].filter((c) => spawnSync('sh', ['-c', `command -v ${c}`]).status !== 0);
  return manque.length ? { disponible: false, raison: `outil(s) absent(s) : ${manque.map((m) => (m === 'bwrap' ? 'bubblewrap' : m)).join(', ')}` } : { disponible: true, raison: 'bubblewrap et socat présents' };
}

const REGLE_GENANTE = 'Edit(/projet/taches.json)';
const union = (a = [], b = []) => [...new Set([...a, ...b])];

/** Fusionne le modèle dans les réglages existants. `bac` : true = bac à sable activé. */
export function fusionner(existant, modele, { bac, domaines = [] }) {
  const r = structuredClone(existant || {});
  r.permissions ||= {};
  for (const cle of ['allow', 'ask', 'deny']) r.permissions[cle] = union(r.permissions[cle], modele.permissions[cle]);
  // Cette règle (posée par d'anciennes versions) empêchait, bac à sable actif, la commande « appforge taches » d'écrire
  // le plan : le bac à sable applique aussi les interdictions « Edit » aux commandes. La protection est assurée par le
  // garde-fou du plugin (hook garde-fichiers).
  r.permissions.deny = r.permissions.deny.filter((x) => x !== REGLE_GENANTE);
  r.permissions.defaultMode ||= modele.permissions.defaultMode;
  r.permissions.blockWritesOutsideWorkingDirectories = true;
  if (bac) {
    r.sandbox = structuredClone(modele.sandbox);
    r.sandbox.network.allowedDomains = union(existant?.sandbox?.network?.allowedDomains, union(modele.sandbox.network.allowedDomains, domaines));
  } else {
    // Sans bac à sable, on ne laisse surtout pas « failIfUnavailable » : toutes les commandes échoueraient.
    r.sandbox = { enabled: false };
  }
  return r;
}

export function verifierReglages(r) {
  const pb = [];
  if (!r || typeof r !== 'object') return ['Le fichier ne contient pas un objet JSON.'];
  const p = r.permissions || {};
  for (const cle of ['allow', 'ask', 'deny']) if (p[cle] !== undefined && (!Array.isArray(p[cle]) || p[cle].some((x) => typeof x !== 'string'))) pb.push(`permissions.${cle} doit être une liste de textes.`);
  for (const regle of [...(p.allow || []), ...(p.ask || []), ...(p.deny || [])]) if (!/^[A-Za-z_]+(\(.+\))?$/.test(regle)) pb.push(`Règle mal formée : ${regle}`);
  if (!(p.allow || []).includes('Bash(appforge *)')) pb.push('La commande « appforge » n\'est pas autorisée (Bash(appforge *)).');
  if (!(p.deny || []).includes('Read(./.env)')) pb.push('La lecture de .env n\'est pas interdite (Read(./.env)).');
  if ((p.deny || []).includes(REGLE_GENANTE)) pb.push('La règle « Edit(/projet/taches.json) » empêche le plugin de tenir son plan quand le bac à sable est actif : relance « appforge reglages appliquer ».');
  if (['bypassPermissions', 'auto'].includes(p.defaultMode)) pb.push(`defaultMode « ${p.defaultMode} » est ignoré dans un fichier de projet.`);
  if (r.sandbox?.enabled && r.sandbox.allowUnsandboxedCommands !== false) pb.push('Bac à sable activé mais contournable (allowUnsandboxedCommands devrait être false).');
  return pb;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [commande, ...reste] = process.argv.slice(2);
  const { options } = analyserArgs(reste);
  const racine = racineOuErreur();
  const fichier = join(racine, '.claude', 'settings.json');
  const modele = lireJson(join(MODELES, 'settings.json'));
  const dispo = bacASableDisponible();
  const voulu = options['bac-a-sable'] || 'auto';
  if (!['auto', 'oui', 'non'].includes(voulu)) echouer('--bac-a-sable attend auto, oui ou non.');
  const bac = voulu === 'oui' ? true : voulu === 'non' ? false : dispo.disponible;
  const domaines = typeof options.domaines === 'string' ? options.domaines.split(',').map((d) => d.trim()).filter(Boolean) : [];
  switch (commande) {
    case 'apercu': {
      console.log(`Bac à sable : ${dispo.disponible ? 'disponible' : 'indisponible'} (${dispo.raison}).`);
      console.log(bac ? 'Réglage prévu : bac à sable ACTIVÉ. Les commandes tournent enfermées dans le dossier du projet, sans demande de permission.' : 'Réglage prévu : bac à sable DÉSACTIVÉ. Seules les commandes listées sont autorisées sans demander ; le reste demandera une permission.');
      console.log(`Autorisé sans demander : ${modele.permissions.allow.join(', ')}`);
      console.log(`Toujours demandé : ${modele.permissions.ask.join(', ')}`);
      console.log(`Toujours interdit : ${modele.permissions.deny.join(', ')}`);
      if (bac) console.log(`Sites joignables depuis le terminal : ${union(modele.sandbox.network.allowedDomains, domaines).join(', ')}`);
      break;
    }
    case 'appliquer': {
      if (voulu === 'oui' && !dispo.disponible) echouer(`Bac à sable demandé mais ${dispo.raison}. Lance /plugin-appforge:verifier-environnement pour savoir quoi installer.`);
      let existant = {};
      if (existsSync(fichier)) {
        try {
          existant = JSON.parse(readFileSync(fichier, 'utf8'));
        } catch {
          echouer('.claude/settings.json existe mais est illisible : corrige-le ou supprime-le avant de continuer.');
        }
      }
      const r = fusionner(existant, modele, { bac, domaines });
      const pb = verifierReglages(r);
      if (pb.length) echouer('Réglages incohérents :\n' + pb.map((p) => '- ' + p).join('\n'));
      ecrireJson(fichier, r);
      journal(racine, `Autorisations du projet écrites (.claude/settings.json), bac à sable ${bac ? 'activé' : 'désactivé'}.`);
      console.log(`.claude/settings.json écrit. Bac à sable : ${bac ? 'activé' : `désactivé (${dispo.raison})`}.`);
      console.log('Ces réglages s\'appliquent à partir de la prochaine session Claude ouverte dans ce dossier.');
      break;
    }
    case 'verifier': {
      if (!existsSync(fichier)) echouer('.claude/settings.json est absent.');
      let r;
      try {
        r = JSON.parse(readFileSync(fichier, 'utf8'));
      } catch (e) {
        echouer('.claude/settings.json n\'est pas un JSON valide : ' + e.message);
      }
      const pb = verifierReglages(r);
      if (pb.length) {
        console.log('Problèmes :\n' + pb.map((p) => '- ' + p).join('\n'));
        process.exit(1);
      }
      console.log(`Réglages valides. Bac à sable : ${r.sandbox?.enabled ? 'activé' : 'désactivé'}.`);
      break;
    }
    default:
      console.log('Usage : appforge reglages apercu | appliquer [--bac-a-sable auto|oui|non] [--domaines a,b] | verifier');
  }
}
