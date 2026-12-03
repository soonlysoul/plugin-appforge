// Outils de test : projet temporaire et lancement des scripts.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLUGIN = join(dirname(fileURLToPath(import.meta.url)), '..');
export const APPFORGE = join(PLUGIN, 'bin', 'appforge');

export function dossierTemp(prefixe = 'appforge-test-') {
  return mkdtempSync(join(tmpdir(), prefixe));
}

/** Lance « appforge … » dans un dossier. Renvoie { code, out, err }. */
export function appforge(cwd, args, options = {}) {
  const r = spawnSync(process.execPath, [APPFORGE, ...args], { cwd, encoding: 'utf8', input: options.input, env: { ...process.env, ...(options.env || {}) } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

export function lancer(cwd, commande, args, options = {}) {
  const r = spawnSync(commande, args, { cwd, encoding: 'utf8', input: options.input, env: { ...process.env, ...(options.env || {}) }, timeout: options.timeout });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

export function tranche(id, extra = {}) {
  return { id, titre: `Tranche ${id}`, type: 'fonctionnalite', preuve: 'node -e "process.exit(0)"', depense: 'aucune', jalon: 1, exigences: ['E-01'], ecrans: ['accueil'], dependances: [], complexite: 3, criteres: ['Ça marche'], ...extra };
}

export function planSimple() {
  return {
    version: 1,
    verrouille: false,
    empreinte: null,
    jalons: [{ n: 1, nom: 'Premier' }, { n: 2, nom: 'Second' }],
    tranches: [tranche('T-01', { type: 'socle' }), tranche('T-02', { dependances: ['T-01'] }), tranche('T-03'), tranche('T-04', { jalon: 2, dependances: ['T-02'] })],
  };
}

/** Projet prêt : initialisé, avec un plan (verrouillé si demandé). */
export function projet({ plan = planSimple(), verrouiller = true, git = false } = {}) {
  const d = dossierTemp();
  if (git) {
    lancer(d, 'git', ['init', '-q']);
    lancer(d, 'git', ['config', 'user.email', 'test@example.com']);
    lancer(d, 'git', ['config', 'user.name', 'Test']);
  }
  const r = appforge(d, ['etat', 'init', '--nom', 'Essai']);
  if (r.code !== 0) throw new Error(r.err);
  if (plan) {
    writeFileSync(join(d, 'projet', 'taches.json'), JSON.stringify(plan, null, 2));
    if (verrouiller) {
      const v = appforge(d, ['taches', 'verrouiller']);
      if (v.code !== 0) throw new Error(v.err);
      appforge(d, ['etat', 'etape', 'construction']);
    }
  }
  if (git) {
    lancer(d, 'git', ['add', '-A']);
    lancer(d, 'git', ['commit', '-qm', 'départ']);
  }
  return d;
}

export const lireTaches = (d) => JSON.parse(readFileSync(join(d, 'projet', 'taches.json'), 'utf8'));
export const lireEtat = (d) => JSON.parse(readFileSync(join(d, 'projet', 'etat.json'), 'utf8'));

export function ecrireRapport(d, id, verdict = 'accepté') {
  mkdirSync(join(d, 'projet', 'evaluations'), { recursive: true });
  writeFileSync(join(d, 'projet', 'evaluations', `${id}.md`), `# Évaluation — ${id}\n\n- Tranche : ${id}\n- Verdict : ${verdict}\n`);
}
