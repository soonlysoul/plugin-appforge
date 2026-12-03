#!/usr/bin/env node
// Affiche une fiche de référence du plugin par son nom.
// Pourquoi une commande : les fiches sont hors du dossier du projet, et les lire directement
// demanderait une permission (ou serait refusé en pilote automatique).
//   appforge doc            liste les fiches
//   appforge doc terrain    affiche la fiche « terrain »
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { RACINE_PLUGIN } from './lib/projet.mjs';

function fiches() {
  const res = [];
  const ajouter = (dossier) => {
    if (!existsSync(dossier)) return;
    for (const f of readdirSync(dossier)) {
      const p = join(dossier, f);
      if (statSync(p).isDirectory()) ajouter(p);
      else if (f.endsWith('.md')) res.push(p);
    }
  };
  ajouter(join(RACINE_PLUGIN, 'references'));
  const skills = join(RACINE_PLUGIN, 'skills');
  if (existsSync(skills)) for (const s of readdirSync(skills)) ajouter(join(skills, s, 'references'));
  ajouter(join(RACINE_PLUGIN, 'templates', 'stacks'));
  return res;
}

const nom = process.argv[2];
const toutes = fiches();
const cle = (p) => basename(p, '.md');
if (!nom || nom === 'aide') {
  console.log('Fiches disponibles (appforge doc <nom>) :');
  for (const p of toutes.sort()) console.log(`  ${cle(p).padEnd(24)} ${relative(RACINE_PLUGIN, p)}`);
  process.exit(0);
}
const voulu = nom.replace(/\.md$/, '');
const trouvee = toutes.find((p) => cle(p) === voulu) || toutes.find((p) => relative(RACINE_PLUGIN, p).replace(/\.md$/, '').endsWith(voulu));
if (!trouvee) {
  console.error(`Fiche inconnue : ${nom}. Fiches disponibles : ${toutes.map(cle).sort().join(', ')}`);
  process.exit(1);
}
process.stdout.write(readFileSync(trouvee, 'utf8'));
