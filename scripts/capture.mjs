#!/usr/bin/env node
// Captures d'écran et erreurs de console, avec le Playwright du projet (ou celui de la machine).
//   appforge capture maquette                       tous les écrans de la maquette, ordinateur + mobile
//   appforge capture page --url URL --sortie f.png  une page quelconque [--mobile] [--plein] [--largeur N --hauteur N]
//   appforge capture page --avec-serveur "npm run dev -- --port {PORT}" --chemin /liste --sortie f.png   démarre, capture, arrête
// Code de sortie : 0 = captures faites sans erreur de page ; 1 = erreur de console ou de chargement ; 2 = outil absent.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { analyserArgs, echouer, racineOuErreur, trouverRacine } from './lib/projet.mjs';

const [commande, ...reste] = process.argv.slice(2);
const { options } = analyserArgs(reste);
const FORMATS = { ordinateur: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };

/** Cherche Playwright dans le projet, puis sur la machine. */
async function chargerPlaywright(racine) {
  const essais = [];
  if (racine) essais.push(createRequire(join(racine, 'package.json')));
  essais.push(createRequire(import.meta.url));
  const g = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' });
  if (g.status === 0 && g.stdout.trim()) essais.push(createRequire(join(g.stdout.trim(), 'x.js')));
  for (const req of essais) {
    for (const nom of ['playwright', '@playwright/test', 'playwright-core']) {
      try {
        const m = req(nom);
        if (m.chromium) return m;
      } catch {
        /* essai suivant */
      }
    }
  }
  return null;
}

function portLibre() {
  return new Promise((ok, ko) => {
    const s = createServer();
    s.on('error', ko);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

async function attendre(url, secondes, processus) {
  for (let i = 0; i < secondes; i++) {
    if (processus.exitCode !== null) return false;
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
      if (r.status < 500) return true;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function arreter(processus) {
  try {
    process.kill(-processus.pid, 'SIGTERM');
  } catch {
    try {
      processus.kill('SIGTERM');
    } catch {
      /* déjà arrêté */
    }
  }
}

async function capturer(navigateur, { url, sortie, format, plein }) {
  const contexte = await navigateur.newContext({ viewport: format, deviceScaleFactor: 1, isMobile: format.width < 600, hasTouch: format.width < 600 });
  const page = await contexte.newPage();
  const erreurs = [];
  page.on('console', (m) => m.type() === 'error' && erreurs.push('console : ' + m.text()));
  page.on('pageerror', (e) => erreurs.push('erreur de script : ' + e.message));
  page.on('requestfailed', (r) => erreurs.push(`ressource non chargée : ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && erreurs.push(`réponse ${r.status()} : ${r.url()}`));
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(300);
    mkdirSync(dirname(sortie), { recursive: true });
    await page.screenshot({ path: sortie, fullPage: !!plein });
  } catch (e) {
    erreurs.push('chargement impossible : ' + e.message.split('\n')[0]);
  }
  await contexte.close();
  return erreurs;
}

const racine = trouverRacine();
const pw = await chargerPlaywright(racine);
if (!pw) {
  console.error("Outil de capture absent : Playwright n'est installé ni dans le projet ni sur la machine.\nPour l'installer dans le projet (téléchargement d'environ 150 Mo, avec l'accord de l'utilisateur) :\n  npm install --save-dev @playwright/test\n  npx playwright install chromium");
  process.exit(2);
}
let navigateur;
try {
  navigateur = await pw.chromium.launch();
} catch (e) {
  console.error('Le navigateur de test ne démarre pas : ' + e.message.split('\n')[0] + '\nEssayer : npx playwright install chromium');
  process.exit(2);
}

let echec = false;
try {
  if (commande === 'maquette') {
    const r = racineOuErreur();
    const d = spawnSync(process.execPath, [join(dirname(new URL(import.meta.url).pathname), '..', 'bin', 'appforge'), 'serveur', 'demarrer', '--maquette'], { cwd: r, encoding: 'utf8' });
    if (d.status !== 0) echouer('Impossible de servir la maquette : ' + (d.stderr || d.stdout));
    const base = /http:\/\/127\.0\.0\.1:\d+\//.exec(d.stdout)?.[0];
    const html = readFileSync(join(r, 'projet', 'maquette', 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const ecrans = [...html.matchAll(/data-ecran="([^"]+)"/g)].map((m) => m[1]);
    if (ecrans.length === 0) echouer('Aucun écran (data-ecran="…") dans projet/maquette/index.html.');
    const voulus = typeof options.ecrans === 'string' ? options.ecrans.split(',') : ecrans;
    for (const id of voulus) {
      for (const [nom, format] of Object.entries(FORMATS)) {
        const sortie = join(r, 'projet', 'maquette', 'captures', `${id}-${nom}.png`);
        const erreurs = await capturer(navigateur, { url: `${base}index.html?nu=1&format=${nom === 'mobile' ? 'telephone' : 'ordinateur'}#${encodeURIComponent(id)}`, sortie, format, plein: true });
        console.log(`${erreurs.length ? 'ERREUR' : 'ok'}  projet/maquette/captures/${id}-${nom}.png`);
        for (const e of erreurs) console.log('        ' + e);
        if (erreurs.length) echec = true;
      }
    }
    console.log(`\n${voulus.length} écran(s) capturé(s) en 2 formats. Adresse de la maquette : ${base}`);
  } else if (commande === 'page') {
    const avecServeur = typeof options['avec-serveur'] === 'string' ? options['avec-serveur'] : null;
    if ((typeof options.url !== 'string' && !avecServeur) || typeof options.sortie !== 'string') echouer('Usage : appforge capture page (--url URL | --avec-serveur "commande {PORT}" [--chemin /x]) --sortie fichier.png [--mobile] [--plein]');
    const format = options.largeur && options.hauteur ? { width: Number(options.largeur), height: Number(options.hauteur) } : options.mobile ? FORMATS.mobile : FORMATS.ordinateur;
    const sortie = resolve(options.sortie);
    let url = options.url;
    let serveur = null;
    if (avecServeur) {
      // Démarrage, capture et arrêt dans la même commande : nécessaire quand chaque commande tourne dans son propre bac à sable.
      const port = await portLibre();
      serveur = spawn(avecServeur.replaceAll('{PORT}', String(port)), { cwd: racine || process.cwd(), shell: true, detached: true, stdio: 'ignore', env: { ...process.env, PORT: String(port) } });
      url = `http://127.0.0.1:${port}${typeof options.chemin === 'string' ? options.chemin : '/'}`;
      const pret = await attendre(`http://127.0.0.1:${port}/`, Number(options.attente || 120), serveur);
      if (!pret) {
        arreter(serveur);
        echouer(`Le serveur ne répond pas (commande : ${avecServeur}).`);
      }
    }
    let erreurs;
    try {
      erreurs = await capturer(navigateur, { url, sortie, format, plein: options.plein });
    } finally {
      if (serveur) arreter(serveur);
    }
    console.log(`${erreurs.length ? 'ERREUR' : 'ok'}  ${sortie}`);
    for (const e of erreurs) console.log('        ' + e);
    if (erreurs.length) echec = true;
  } else {
    console.log('Usage : appforge capture maquette [--ecrans a,b] | appforge capture page --url URL --sortie fichier.png [--mobile] [--plein]');
  }
} finally {
  await navigateur.close();
}
process.exit(echec ? 1 : 0);
