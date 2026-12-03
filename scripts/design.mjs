#!/usr/bin/env node
// Design tokens et cohérence du design. Voir « appforge design aide ».
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { analyserArgs, echouer, racineOuErreur } from './lib/projet.mjs';
import { lireTokensCss, verifierDesign, versJson, versTs } from './lib/design.mjs';

const AIDE = `Usage : appforge design <commande>
  tokens [--ts chemin]   génère projet/maquette/tokens.json depuis tokens.css (et un module TypeScript si demandé)
  verifier               contrôle : fichiers présents, tokens.json à jour, aucun token inconnu, aucune couleur en dur
  page                   produit projet/maquette/maquette-autonome.html (un seul fichier, ouvrable par double-clic)`;

const [commande, ...reste] = process.argv.slice(2);
const { options } = analyserArgs(reste);

switch (commande) {
  case undefined:
  case 'aide':
    console.log(AIDE);
    break;
  case 'tokens': {
    const racine = racineOuErreur();
    const fCss = join(racine, 'projet', 'maquette', 'tokens.css');
    if (!existsSync(fCss)) echouer('projet/maquette/tokens.css est absent.');
    const tokens = lireTokensCss(readFileSync(fCss, 'utf8'));
    if (tokens.size === 0) echouer('tokens.css ne définit aucun token (« --nom: valeur; »).');
    const json = versJson(tokens);
    writeFileSync(join(racine, 'projet', 'maquette', 'tokens.json'), JSON.stringify(json, null, 2) + '\n');
    let message = `tokens.json généré : ${tokens.size} tokens (${Object.keys(json).join(', ')}).`;
    if (typeof options.ts === 'string') {
      const cible = resolve(racine, options.ts);
      if (!cible.startsWith(racine)) echouer('Le chemin --ts doit rester dans le projet.');
      mkdirSync(dirname(cible), { recursive: true });
      writeFileSync(cible, versTs(json));
      message += ` Module TypeScript : ${options.ts}.`;
    }
    console.log(message);
    break;
  }
  case 'verifier': {
    const pb = verifierDesign(racineOuErreur());
    if (pb.length === 0) {
      console.log('Design cohérent : fichiers présents, tokens à jour, aucun token inconnu, aucune couleur en dur.');
      break;
    }
    const titres = { fichier_absent: 'Fichiers manquants', json_desynchronise: 'tokens.json pas à jour', token_inconnu: 'Tokens inconnus', couleur_en_dur: 'Couleurs écrites en dur' };
    for (const [type, titre] of Object.entries(titres)) {
      const liste = pb.filter((p) => p.type === type);
      if (!liste.length) continue;
      console.log(`${titre} (${liste.length}) :`);
      for (const p of liste.slice(0, 30)) console.log('  - ' + p.message);
      if (liste.length > 30) console.log(`  … et ${liste.length - 30} autre(s).`);
    }
    console.log('\nUne ligne qui doit vraiment garder une couleur en dur peut porter le commentaire « couleur-ok ».');
    process.exit(1);
  }
  // eslint-disable-next-line no-fallthrough
  case 'page': {
    const racine = racineOuErreur();
    const dm = join(racine, 'projet', 'maquette');
    const f = join(dm, 'index.html');
    if (!existsSync(f)) echouer('projet/maquette/index.html est absent.');
    let html = readFileSync(f, 'utf8');
    // On remplace chaque feuille de style et chaque script local par son contenu.
    html = html.replace(/<link\s+rel="stylesheet"\s+href="([^":]+)"\s*\/?>/g, (tout, href) => {
      const p = join(dm, href);
      return existsSync(p) ? `<style>\n${readFileSync(p, 'utf8')}\n</style>` : tout;
    });
    html = html.replace(/<script\s+src="([^":]+)"\s*><\/script>/g, (tout, src) => {
      const p = join(dm, src);
      return existsSync(p) ? `<script>\n${readFileSync(p, 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>` : tout;
    });
    const sortie = join(dm, 'maquette-autonome.html');
    writeFileSync(sortie, html);
    console.log(`Maquette en un seul fichier : projet/maquette/maquette-autonome.html (${Math.round(html.length / 1024)} Ko). Elle s'ouvre par double-clic, sans serveur.`);
    break;
  }
  default:
    echouer(`Commande inconnue : ${commande}\n${AIDE}`, 2);
}
