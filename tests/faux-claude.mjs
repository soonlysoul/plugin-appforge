#!/usr/bin/env node
// Faux « claude » pour les tests du pilote. Scénario lu dans faux-claude.json (dossier courant) :
//   { "appels": 0, "limite_au": [1], "echec_au": [], "rien_au": [] }
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APPFORGE = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'appforge');
const sc = existsSync('faux-claude.json') ? JSON.parse(readFileSync('faux-claude.json', 'utf8')) : {};
sc.appels = (sc.appels || 0) + 1;
writeFileSync('faux-claude.json', JSON.stringify(sc));
appendFileSync('faux-claude.log', JSON.stringify({ appel: sc.appels, cle: process.env.ANTHROPIC_API_KEY ?? null, jeton: process.env.ANTHROPIC_AUTH_TOKEN ?? null, pilote: process.env.APPFORGE_PILOTE ?? null, atelier: process.env.APPFORGE_ATELIER ?? null, args: process.argv.slice(2) }) + '\n');
const dire = (o) => console.log(JSON.stringify(o));
const id = /(T-\d+)/.exec(process.argv[process.argv.indexOf('-p') + 1] || '')?.[1];
const af = (...a) => spawnSync(process.execPath, [APPFORGE, ...a], { encoding: 'utf8' });

dire({ type: 'system', subtype: 'init', session_id: 's' + sc.appels });
if ((sc.limite_au || []).includes(sc.appels)) {
  dire({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: Math.floor(Date.now() / 1000) + 5, rateLimitType: 'five_hour' } });
  dire({ type: 'result', subtype: 'success', is_error: true, api_error_status: 429, result: "You've hit your 5-hour limit · resets 3:45pm", session_id: 's' + sc.appels });
  process.exit(1);
}
if ((sc.rien_au || []).includes(sc.appels) || sc.toujours_rien) {
  dire({ type: 'result', subtype: 'success', is_error: false, result: 'Je réfléchis.', session_id: 's' + sc.appels });
  process.exit(0);
}
af('taches', 'demarrer', id);
if ((sc.echec_au || []).includes(sc.appels)) {
  af('taches', 'echec', id, '--type', 'code', '--raison', 'essai raté');
  dire({ type: 'result', subtype: 'success', is_error: false, result: `${id} en échec`, session_id: 's' + sc.appels });
  process.exit(0);
}
mkdirSync('projet/evaluations', { recursive: true });
writeFileSync(`projet/evaluations/${id}.md`, `# Évaluation — ${id}\n\n- Verdict : accepté\n`);
const v = af('taches', 'valider', id);
dire({ type: 'result', subtype: 'success', is_error: false, result: `${id} validée ${v.status}`, total_cost_usd: 0.1, num_turns: 3, session_id: 's' + sc.appels });
