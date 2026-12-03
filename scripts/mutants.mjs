#!/usr/bin/env node
// Mutants légers : on introduit volontairement une petite erreur dans le code, on relance les tests,
// et on vérifie qu'ils échouent. Un test qui passe malgré l'erreur ne vérifie rien.
//   appforge mutants T-03 [--commande "npm run test"]
// Lit projet/evaluations/T-03.mutants.json (écrit par l'évaluateur) :
//   { "commande": "npm run test", "mutants": [ { "id": "M1", "fichier": "src/…", "chercher": "a > b", "remplacer": "a >= b", "description": "…" } ] }
// Écrit pour chaque mutant « detecte » : true (les tests ont échoué, c'est bien) ou false (mutant survivant).
// Le code est toujours restauré, même en cas d'interruption.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { analyserArgs, echouer, ecrireJson, lireJson, lireTaches, maintenant, racineOuErreur } from './lib/projet.mjs';

const [id, ...reste] = process.argv.slice(2);
const { options } = analyserArgs(reste);
if (!id || !/^T-\d+$/.test(id)) echouer('Usage : appforge mutants T-NN [--commande "…"]', 2);

const racine = racineOuErreur();
const fichierMutants = join(racine, 'projet', 'evaluations', `${id}.mutants.json`);
if (!existsSync(fichierMutants)) echouer(`projet/evaluations/${id}.mutants.json est absent : c'est l'évaluateur qui l'écrit.`);
const donnees = lireJson(fichierMutants);
const mutants = donnees.mutants || [];
if (mutants.length === 0) echouer('Aucun mutant dans le fichier.');
const tranche = lireTaches(racine).tranches.find((t) => t.id === id);
const commande = (typeof options.commande === 'string' && options.commande) || donnees.commande || tranche?.preuve;
if (!commande) echouer('Aucune commande de test : indique --commande ou « commande » dans le fichier.');

const lancer = () => spawnSync(commande, { cwd: racine, shell: true, encoding: 'utf8', timeout: 20 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
const sauvegarde = join(racine, 'projet', 'evaluations', `.${id}.mutant-en-cours.json`);

// Une interruption précédente a pu laisser un mutant dans le code : on restaure d'abord.
function restaurerSauvegarde() {
  if (!existsSync(sauvegarde)) return;
  try {
    const s = JSON.parse(readFileSync(sauvegarde, 'utf8'));
    writeFileSync(s.chemin, s.contenu);
  } finally {
    unlinkSync(sauvegarde);
  }
}
restaurerSauvegarde();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { restaurerSauvegarde(); process.exit(130); });

// 1. Sans mutant, les tests doivent passer : sinon le résultat ne voudrait rien dire.
console.error(`Tests sans erreur volontaire : ${commande}`);
const base = lancer();
if (base.status !== 0) echouer(`Les tests échouent déjà sans mutant (code ${base.status ?? 'délai dépassé'}) : corriger d'abord.\n${((base.stdout || '') + (base.stderr || '')).trim().split('\n').slice(-15).join('\n')}`, 4);

let survivants = 0;
let invalides = 0;
for (const m of mutants) {
  const chemin = resolve(racine, m.fichier || '');
  m.detecte = null;
  m.erreur = undefined;
  if (!m.id || !m.fichier || typeof m.chercher !== 'string' || typeof m.remplacer !== 'string' || !m.chercher) m.erreur = 'mutant incomplet (id, fichier, chercher, remplacer)';
  else if (!chemin.startsWith(racine + sep) || chemin.startsWith(join(racine, 'projet') + sep) || /(^|\/)(tests?|__tests__|e2e)\//.test(m.fichier) || /(\.|^|\/)(test|spec)\.[a-z]+$/.test(m.fichier)) m.erreur = 'le mutant doit viser le code de l\'application, pas les tests ni le dossier projet/';
  else if (!existsSync(chemin)) m.erreur = 'fichier introuvable';
  else {
    const original = readFileSync(chemin, 'utf8');
    const occurrences = original.split(m.chercher).length - 1;
    if (occurrences !== 1) m.erreur = `le texte à remplacer apparaît ${occurrences} fois (il doit apparaître exactement une fois)`;
    else if (m.chercher === m.remplacer) m.erreur = 'le remplacement est identique à l\'original';
    else {
      writeFileSync(sauvegarde, JSON.stringify({ chemin, contenu: original }));
      const debut = Date.now();
      try {
        writeFileSync(chemin, original.replace(m.chercher, m.remplacer));
        const r = lancer();
        m.detecte = r.status !== 0;
      } finally {
        writeFileSync(chemin, original);
        unlinkSync(sauvegarde);
      }
      m.duree_s = Math.round((Date.now() - debut) / 1000);
    }
  }
  if (m.erreur) {
    invalides++;
    console.log(`INVALIDE   ${m.id || '?'} : ${m.erreur}`);
  } else if (m.detecte) console.log(`détecté    ${m.id} : ${m.description || m.fichier} (les tests ont bien échoué)`);
  else {
    survivants++;
    console.log(`SURVIVANT  ${m.id} : ${m.description || m.fichier} — les tests passent malgré l'erreur : ils ne vérifient pas ce comportement.`);
  }
}
donnees.commande = commande;
donnees.execute_le = maintenant();
ecrireJson(fichierMutants, donnees);
console.log(`\n${mutants.length - survivants - invalides} détecté(s), ${survivants} survivant(s), ${invalides} invalide(s).`);
process.exit(survivants || invalides ? 1 : 0);
