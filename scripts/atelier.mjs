#!/usr/bin/env node
// Le lanceur « atelier » : ouvre Claude Code dans le terminal, et change de session à sa place.
//
// Aucun programme ne peut vider la conversation de Claude Code de l'intérieur. Le lanceur fait donc
// le tour par l'extérieur : il ouvre « claude », surveille une marque posée par le plugin quand une
// note de passation est écrite et que la session est au repos (projet/journal/relance.json), ferme
// alors la session proprement (signal d'arrêt) et en ouvre une neuve, que le hook de démarrage réveille.
//
//   node atelier.mjs <dossier> [options de claude…]   (c'est ce que fait le fichier ./atelier du projet)
//   appforge atelier installer                        crée ou remet à jour le fichier ./atelier
//
// Garde-fous : jamais de clé payante (on reste sur l'abonnement), pas plus de 6 relances par heure,
// arrêt si la session neuve plante tout de suite, et jamais de relance quand la personne quitte elle-même.
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { installerAtelier, MAX_PAR_HEURE } from './lib/passation.mjs';
import { trouverRacine } from './lib/projet.mjs';

/** L'environnement de la session : sans clé payante, et marqué « ouvert par le lanceur ». */
export function environnementAtelier(base = process.env) {
  const env = { ...base };
  // Rester sur l'abonnement : une clé API ferait payer à l'usage sans prévenir.
  for (const c of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) delete env[c];
  delete env.APPFORGE_PILOTE;
  env.APPFORGE_ATELIER = '1';
  return env;
}

/**
 * Claude Code a-t-il déjà noté ce dossier comme « de confiance » ? Lecture seule d'une valeur de son fichier de
 * réglages (vue ici avec la version 2.1.337). Dans le doute : non. Le lanceur ne répond jamais à cette question
 * à la place de la personne : il lui affiche seulement le geste.
 */
export function dossierDeConfiance(dossier, env = process.env) {
  try {
    const reglages = JSON.parse(readFileSync(join(env.CLAUDE_CONFIG_DIR || homedir(), '.claude.json'), 'utf8'));
    return reglages?.projects?.[dossier]?.hasTrustDialogAccepted === true;
  } catch {
    return false;
  }
}

/** Les options d'une session relancée : les mêmes, sans reprise d'ancienne conversation ni message de départ. */
export function argumentsDeRelance(args) {
  const res = [];
  let i = args[0] && !args[0].startsWith('-') ? 1 : 0; // un message de départ ne se rejoue pas
  for (; i < args.length; i++) {
    const a = args[i];
    if (['-c', '--continue', '--fork-session'].includes(a)) continue;
    if (['-r', '--resume', '--session-id'].includes(a)) {
      if (args[i + 1] && !args[i + 1].startsWith('-')) i++;
      continue;
    }
    if (/^--(resume|session-id)=/.test(a)) continue;
    res.push(a);
  }
  return res;
}

async function principal() {
  const [premier, ...args] = process.argv.slice(2);
  if (premier === 'installer' && !existsSync(premier)) {
    const racine = trouverRacine();
    if (!racine) {
      console.error("Erreur : ce dossier n'est pas un projet appforge.");
      process.exit(1);
    }
    const r = installerAtelier(racine);
    console.log(`${r.change ? 'Fichier créé ou remis à jour' : 'Fichier déjà à jour'} : ${r.chemin}\nPour ouvrir Claude avec le lanceur, depuis le dossier du projet : ./atelier`);
    return;
  }
  if (process.env.CLAUDECODE || process.env.CLAUDE_CODE_SESSION_ID) {
    console.error("Erreur : le lanceur s'ouvre depuis ton terminal, pas depuis l'intérieur de Claude. Quitte Claude, puis lance ./atelier dans le dossier du projet.");
    process.exit(2);
  }
  const dossier = resolve(premier || process.cwd());
  const marque = join(dossier, 'projet', 'journal', 'relance.json');
  const max = Number(process.env.APPFORGE_ATELIER_MAX || MAX_PAR_HEURE);
  const intervalle = Number(process.env.APPFORGE_ATELIER_INTERVALLE_MS || 1000);
  const pause = Number(process.env.APPFORGE_ATELIER_PAUSE_MS ?? 300);
  const tracer = (evenement, donnees = {}) => {
    try {
      if (existsSync(join(dossier, 'projet', 'etat.json'))) appendFileSync(join(dossier, 'projet', 'journal', 'passations.jsonl'), JSON.stringify({ quand: new Date().toISOString(), evenement, ...donnees }) + '\n');
    } catch {
      /* la trace ne doit jamais gêner */
    }
  };
  const noteEnAttente = () => {
    try {
      return JSON.parse(readFileSync(join(dossier, 'projet', 'etat.json'), 'utf8')).passation?.note?.statut === 'en_attente';
    } catch {
      return false;
    }
  };
  const lireMarque = () => {
    try {
      return JSON.parse(readFileSync(marque, 'utf8'));
    } catch {
      return {};
    }
  };

  // Ctrl-C s'adresse à Claude, pas au lanceur. Un arrêt du lanceur ferme aussi Claude.
  process.on('SIGINT', () => {});
  let enfant = null;
  for (const s of ['SIGTERM', 'SIGHUP']) process.on(s, () => (enfant ? enfant.kill(s) : process.exit(1)));

  rmSync(marque, { force: true }); // une marque restée d'une autre fois ne vaut plus rien
  const relances = [];
  let argsSession = args;
  let relancee = false;
  tracer('lanceur_demarre');
  for (;;) {
    const debut = Date.now();
    const fin = await new Promise((ok) => {
      let relance = false;
      let tueur = null;
      enfant = spawn(process.env.APPFORGE_CLAUDE || 'claude', argsSession, { cwd: dossier, env: environnementAtelier(), stdio: 'inherit' });
      const veille = setInterval(() => {
        if (relance || !existsSync(marque)) return;
        const m = lireMarque();
        rmSync(marque, { force: true });
        if (relances.filter((t) => Date.now() - t < 3_600_000).length >= max) {
          tracer('lanceur_plafond', { session: m.session_id || null, max });
          return; // plafond atteint : on laisse la session ouverte, la personne garde la main
        }
        relance = true;
        tracer('lanceur_ferme', { session: m.session_id || null });
        enfant.kill('SIGTERM'); // arrêt propre : Claude Code enregistre et rend le terminal
        tueur = setTimeout(() => enfant.kill('SIGKILL'), 10_000);
      }, intervalle);
      const terminer = (code, signal) => {
        clearInterval(veille);
        clearTimeout(tueur);
        ok({ code, signal, relance });
      };
      enfant.on('error', (e) => {
        console.error(`Erreur : impossible de lancer Claude Code (${e.message}).`);
        terminer(127, null);
      });
      enfant.on('exit', terminer);
    });
    enfant = null;
    if (!fin.relance) {
      if (relancee && fin.code && Date.now() - debut < 3000) console.error(`Le lanceur s'est arrêté : la session neuve de Claude s'est fermée tout de suite (code ${fin.code}). Rien n'est perdu : l'état est dans le dossier projet/. Relance ./atelier.`);
      if (noteEnAttente()) console.error('Une passation attend encore : Claude s\'est refermé avant de la reprendre. Rien n\'est perdu : relance ./atelier, la suite reprendra toute seule. Si Claude demande s\'il peut faire confiance à ce dossier, choisis « Yes, I trust this folder » (flèche du bas, puis Entrée).');
      tracer('lanceur_fin', { code: fin.code ?? null });
      process.exit(fin.code ?? (fin.signal ? 1 : 0));
    }
    relances.push(Date.now());
    argsSession = argumentsDeRelance(args);
    relancee = true;
    if (pause > 0) await new Promise((ok) => setTimeout(ok, pause));
    if (!dossierDeConfiance(dossier)) console.log('Claude se rouvre. S\'il demande s\'il peut faire confiance à ce dossier : choisis « Yes, I trust this folder » (flèche du bas, puis Entrée). Claude Code le demande une seule fois par dossier.');
    tracer('lanceur_ouvre', { numero: relances.length });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
