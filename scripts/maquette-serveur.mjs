#!/usr/bin/env node
// Petit serveur de fichiers pour la maquette (les outils de navigateur refusent file://).
// Usage : node maquette-serveur.mjs [--dossier projet/maquette] [--port 0]
// N'écoute que sur cette machine (127.0.0.1). Aucune dépendance.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { analyserArgs } from './lib/projet.mjs';

const { options } = analyserArgs(process.argv.slice(2));
const dossier = resolve(typeof options.dossier === 'string' ? options.dossier : 'projet/maquette');
const port = Number(options.port ?? process.env.PORT ?? 0);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

if (!existsSync(dossier)) {
  console.error('Dossier introuvable : ' + dossier);
  process.exit(1);
}

const serveur = createServer((req, res) => {
  let chemin;
  try {
    chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end('Adresse invalide');
    return;
  }
  let fichier = normalize(join(dossier, chemin));
  if (fichier !== dossier && !fichier.startsWith(dossier + sep)) {
    res.writeHead(403).end('Interdit');
    return;
  }
  if (existsSync(fichier) && statSync(fichier).isDirectory()) fichier = join(fichier, 'index.html');
  if (!existsSync(fichier)) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Introuvable : ' + chemin);
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(fichier).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(fichier).pipe(res);
});
serveur.listen(port, '127.0.0.1', () => {
  console.log(`Maquette servie sur http://127.0.0.1:${serveur.address().port}/ (dossier ${dossier})`);
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => serveur.close(() => process.exit(0)));
