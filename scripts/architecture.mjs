#!/usr/bin/env node
// Garde-fou d'architecture : règles de dépendances (dependency-cruiser) + fiches feature.json.
//   appforge architecture
// Code 0 : tout va bien. 1 : violation. 2 : outil absent ou analyse vide.
// Piège connu : avec TypeScript 7.0, dependency-cruiser analyse 0 fichier et dit « aucune violation ».
// On échoue donc explicitement si rien n'a été analysé.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { echouer, racineOuErreur } from './lib/projet.mjs';

/** Fichiers de code sous un dossier (hors tests). */
export function fichiersDeCode(dossier) {
  const res = [];
  const parcourir = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) {
        if (!['node_modules', '__tests__'].includes(f)) parcourir(p);
      } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(f) && !/\.(test|spec|d)\.[a-z]+$/.test(f)) res.push(p);
    }
  };
  if (existsSync(dossier)) parcourir(dossier);
  return res;
}

/** Contrôle des fiches de fonctionnalité. Renvoie la liste des problèmes. */
export function verifierFiches(racine) {
  const pb = [];
  const dossier = join(racine, 'src', 'features');
  if (!existsSync(dossier)) return pb;
  for (const nom of readdirSync(dossier)) {
    const d = join(dossier, nom);
    if (!statSync(d).isDirectory()) continue;
    if (!['index.ts', 'index.tsx'].some((f) => existsSync(join(d, f)))) pb.push(`src/features/${nom} : pas de index.ts (ce que la fonctionnalité expose aux autres).`);
    const f = join(d, 'feature.json');
    if (!existsSync(f)) {
      pb.push(`src/features/${nom} : feature.json manquant.`);
      continue;
    }
    let fiche;
    try {
      fiche = JSON.parse(readFileSync(f, 'utf8'));
    } catch {
      pb.push(`src/features/${nom}/feature.json : JSON invalide.`);
      continue;
    }
    if (fiche.id !== nom) pb.push(`src/features/${nom}/feature.json : « id » doit valoir « ${nom} ».`);
    for (const c of ['nom', 'resume']) if (!fiche[c] || String(fiche[c]).includes('{{')) pb.push(`src/features/${nom}/feature.json : « ${c} » à remplir.`);
    for (const o of fiche.ouModifier || []) if (!o.fichier || !existsSync(join(racine, o.fichier))) pb.push(`src/features/${nom}/feature.json : « ouModifier » cite ${o.fichier || '(vide)'}, introuvable.`);
    for (const t of fiche.tests || []) if (!existsSync(join(racine, t))) pb.push(`src/features/${nom}/feature.json : test ${t} introuvable.`);
  }
  return pb;
}

/** Interprète le JSON de dependency-cruiser. */
export function interpreter(json, nbFichiers) {
  const pb = [];
  const analyses = json?.summary?.totalCruised ?? 0;
  if (analyses === 0) return { analyses, vide: true, pb: ['Aucun fichier analysé. Cause la plus fréquente : TypeScript 7.0, incompatible avec le contrôle d\'architecture → installer typescript@^6 (npm install --save-dev typescript@^6).'] };
  if (nbFichiers > 0 && analyses < Math.ceil(nbFichiers / 2)) pb.push(`Seulement ${analyses} fichier(s) analysé(s) sur ${nbFichiers} : la configuration du contrôle est à revoir.`);
  for (const v of json.summary.violations || []) {
    if (v.rule?.severity !== 'error') continue;
    const chemin = v.cycle ? [v.from, ...v.cycle.map((c) => c.name || c)].join(' → ') : `${v.from} → ${v.to}`;
    pb.push(`${v.rule.name} : ${chemin}`);
  }
  return { analyses, vide: false, pb };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const racine = racineOuErreur();
  if (!existsSync(join(racine, 'src'))) echouer('Pas de dossier src/ : rien à contrôler.', 2);
  const binaire = join(racine, 'node_modules', '.bin', process.platform === 'win32' ? 'depcruise.cmd' : 'depcruise');
  if (!existsSync(binaire)) echouer('dependency-cruiser n\'est pas installé dans le projet : npm install --save-dev dependency-cruiser', 2);
  const r = spawnSync(binaire, ['src', '--output-type', 'json'], { cwd: racine, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, shell: process.platform === 'win32' });
  let json;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    echouer('Le contrôle d\'architecture n\'a pas rendu de résultat lisible :\n' + (r.stderr || r.stdout || '').trim().split('\n').slice(-10).join('\n'), 2);
  }
  const res = interpreter(json, fichiersDeCode(join(racine, 'src')).length);
  const fiches = verifierFiches(racine);
  const tous = [...res.pb, ...fiches];
  if (tous.length) {
    console.log(`Architecture : ${tous.length} problème(s)\n` + tous.map((p) => '  - ' + p).join('\n'));
    process.exit(res.vide ? 2 : 1);
  }
  console.log(`Architecture correcte : ${res.analyses} fichier(s) analysé(s), aucune règle enfreinte, fiches de fonctionnalité à jour.`);
}
