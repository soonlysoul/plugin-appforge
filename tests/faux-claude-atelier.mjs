#!/usr/bin/env node
// Faux « claude » avec écran, pour les tests du lanceur. Scénario lu dans faux-atelier.json (dossier courant) :
//   { "plan": ["passation", "quitter"] }   une entrée par lancement, la dernière sert pour les suivants
//   passation : la session écrit sa marque de relance (comme le hook de fin de tour), puis reste ouverte
//               jusqu'à ce qu'on la ferme ; faute de quoi « la personne » finit par quitter (duree_ms)
//   quitter   : la personne quitte tout de suite (code 0)
//   planter   : arrêt immédiat en erreur (code 1)
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const sc = existsSync('faux-atelier.json') ? JSON.parse(readFileSync('faux-atelier.json', 'utf8')) : {};
sc.appels = (sc.appels || 0) + 1;
writeFileSync('faux-atelier.json', JSON.stringify(sc));
const plan = sc.plan || ['quitter'];
const role = plan[Math.min(sc.appels, plan.length) - 1];
const noter = (extra = {}) => appendFileSync('faux-atelier.log', JSON.stringify({ appel: sc.appels, role, cle: process.env.ANTHROPIC_API_KEY ?? null, jeton: process.env.ANTHROPIC_AUTH_TOKEN ?? null, atelier: process.env.APPFORGE_ATELIER ?? null, pilote: process.env.APPFORGE_PILOTE ?? null, args: process.argv.slice(2), ...extra }) + '\n');
noter();

if (role === 'planter') process.exit(1);
if (role === 'quitter') process.exit(0);

// role === 'passation'
process.on('SIGTERM', () => {
  noter({ signal: 'SIGTERM' });
  process.exit(143);
});
setTimeout(() => {
  mkdirSync('projet/journal', { recursive: true });
  writeFileSync('projet/journal/relance.json', JSON.stringify({ session_id: 'session-' + sc.appels, quand: new Date().toISOString() }));
}, 80);
setTimeout(() => process.exit(0), Number(sc.duree_ms || 2500));
