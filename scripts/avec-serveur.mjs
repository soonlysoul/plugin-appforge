#!/usr/bin/env node
// Démarre l'application, lance une commande pendant qu'elle tourne, puis l'arrête.
// Tout se passe dans un seul processus : indispensable quand chaque commande tourne dans son propre bac à sable.
//   appforge avec-serveur --serveur "npm run dev -- --port {PORT}" [--attente 120] -- node projet/evaluations/T-03-verif.mjs
// La commande reçoit l'adresse de l'application dans la variable APP_URL (et le port dans PORT).
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { trouverRacine } from './lib/projet.mjs';

const args = process.argv.slice(2);
const coupe = args.indexOf('--');
const avant = coupe === -1 ? args : args.slice(0, coupe);
const commande = coupe === -1 ? [] : args.slice(coupe + 1);
const option = (nom, defaut) => (avant.includes(nom) ? avant[avant.indexOf(nom) + 1] : defaut);
const serveurCmd = option('--serveur');
const attente = Number(option('--attente', 120));
if (!serveurCmd || commande.length === 0) {
  console.error('Usage : appforge avec-serveur --serveur "commande {PORT}" [--attente 120] -- commande à lancer');
  process.exit(2);
}
const cwd = trouverRacine() || process.cwd();

const port = await new Promise((ok, ko) => {
  const s = createServer();
  s.on('error', ko);
  s.listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => ok(p));
  });
});
const url = `http://127.0.0.1:${port}`;
let sortieServeur = '';
const serveur = spawn(serveurCmd.replaceAll('{PORT}', String(port)), { cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(port) } });
serveur.stdout.on('data', (d) => (sortieServeur = (sortieServeur + d).slice(-4000)));
serveur.stderr.on('data', (d) => (sortieServeur = (sortieServeur + d).slice(-4000)));

function arreter() {
  try {
    process.kill(-serveur.pid, 'SIGTERM');
  } catch {
    /* déjà arrêté */
  }
}
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { arreter(); process.exit(130); });

let pret = false;
for (let i = 0; i < attente && !pret; i++) {
  if (serveur.exitCode !== null) break;
  try {
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(3000) });
    pret = r.status < 500;
  } catch {
    /* pas encore prêt */
  }
  if (!pret) await new Promise((r) => setTimeout(r, 1000));
}
if (!pret) {
  arreter();
  console.error(`Le serveur n'a pas répondu sur ${url} (commande : ${serveurCmd}).\n--- fin de sa sortie ---\n${sortieServeur.trim().split('\n').slice(-15).join('\n')}`);
  process.exit(1);
}
const enfant = spawn(commande[0], commande.slice(1), { cwd, stdio: 'inherit', env: { ...process.env, APP_URL: url, PORT: String(port) } });
enfant.on('error', (e) => {
  arreter();
  console.error('Commande impossible à lancer : ' + e.message);
  process.exit(127);
});
enfant.on('exit', (code) => {
  arreter();
  process.exit(code ?? 1);
});
