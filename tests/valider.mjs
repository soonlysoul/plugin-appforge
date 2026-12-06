#!/usr/bin/env node
// Contrôle de validation du plugin : « npm run valider ».
// Lance « claude plugin validate . --strict --json » et réussit seulement si la validation stricte
// ne signale RIEN D'AUTRE que l'avertissement connu sur le dossier bin/ (refusé par le catalogue de
// claude.ai, accepté par Claude Code). Décision de l'utilisateur : docs/QUESTIONS.md, Q-27.
// Toute erreur, tout autre avertissement, ou un rapport illisible → échec.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Le seul avertissement toléré : il porte sur « bin » et dit que claude.ai refuse ce dossier. */
const estConnu = (a) => a?.path === 'bin' && /claude\.ai refuses a plugin with files in its bin\/ folder/.test(a?.message || '');

const decrire = (ou, x) => `${ou}${x?.path ? ` (${x.path})` : ''} : ${x?.message ?? JSON.stringify(x)}`;

/** Juge un rapport de validation. Renvoie { ok, problemes[], connus }. Fonction pure, pour les tests. */
export function jugerValidation(rapport) {
  const refus = (raison) => ({ ok: false, problemes: [raison], connus: 0 });
  if (!rapport || typeof rapport !== 'object') return refus('Rapport de validation illisible ou inattendu.');
  if (rapport.strict !== true) return refus('La validation n\'a pas tourné en mode strict : on ne peut rien conclure.');
  if (!rapport.manifest || !Array.isArray(rapport.contents)) return refus('Rapport de validation inattendu : il manque « manifest » ou « contents ».');
  const problemes = [];
  let connus = 0;
  for (const partie of [rapport.manifest, ...rapport.contents]) {
    const ou = partie?.type || 'partie';
    for (const e of partie?.errors || []) problemes.push(decrire(`Erreur, ${ou}`, e));
    for (const a of partie?.warnings || []) {
      if (estConnu(a)) connus++;
      else problemes.push(decrire(`Avertissement, ${ou}`, a));
    }
  }
  return { ok: problemes.length === 0, problemes, connus };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
  const r = spawnSync(process.env.APPFORGE_CLAUDE || 'claude', ['plugin', 'validate', '.', '--strict', '--json'], { cwd: racine, encoding: 'utf8' });
  if (r.error) {
    console.error(`Impossible de lancer la validation : ${r.error.message}`);
    process.exit(2);
  }
  let rapport = null;
  try {
    rapport = JSON.parse(r.stdout);
  } catch {
    /* jugé illisible ci-dessous */
  }
  const j = jugerValidation(rapport);
  if (!j.ok) {
    console.error('Validation stricte : problèmes à corriger.\n' + j.problemes.map((p) => '- ' + p).join('\n'));
    process.exit(1);
  }
  console.log(j.connus ? `Validation stricte : rien d'autre que l'avertissement connu sur bin/ (${j.connus}).` : 'Validation stricte : aucun avertissement.');
}
