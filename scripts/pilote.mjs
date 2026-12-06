#!/usr/bin/env node
// Pilote automatique : construit les tranches en arrière-plan, une session « claude -p » par tranche
// (contexte neuf à chaque fois), attend et reprend tout seul après une limite d'usage, s'arrête à
// l'étape à essayer, au blocage ou à la fin.
//   appforge pilote demarrer [--sessions 20]   lance en arrière-plan
//   appforge pilote arreter                    arrêt propre (après la session en cours) ; --tout-de-suite pour couper
//   appforge pilote etat                       en marche ? où en est-il ?
//   appforge pilote journal [--lignes 30]      dernières lignes du journal
//   appforge pilote boucle                     (interne) la boucle elle-même, au premier plan
// Garde-fous : nombre maximum de sessions, arrêt après 3 sessions sans progrès, jamais de clé API
// (on reste sur l'abonnement), arrêt si des crédits payants seraient consommés.
import { spawn } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyserArgs, echouer, ecrireEtat, horodatage, journal, lireEtat, lireTaches, maintenant, racineOuErreur, RACINE_PLUGIN } from './lib/projet.mjs';
import { compter, integre, signatureAvancement, suivante, MAX_ESSAIS } from './lib/taches.mjs';
import { analyser } from './limite.mjs';
import { moyensPour } from './lib/routeur.mjs';
import { envoyer } from './telegram.mjs';
import { annuler as annulerNote, ecrireNote } from './lib/passation.mjs';

const [commande, ...reste] = process.argv.slice(2);
const { options } = analyserArgs(reste);
const racine = racineOuErreur();
const dossier = join(racine, 'projet', 'journal');
const F_PID = join(dossier, 'pilote.pid');
const F_ARRET = join(dossier, 'pilote.arret');
const F_LOG = join(dossier, 'pilote.log');
mkdirSync(join(dossier, 'sessions'), { recursive: true });

const noter = (ligne) => appendFileSync(F_LOG, `${horodatage()} ${ligne}\n`);
const vivant = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const pidEnMarche = () => {
  if (!existsSync(F_PID)) return null;
  const pid = Number(readFileSync(F_PID, 'utf8').trim());
  return pid && vivant(pid) ? pid : null;
};
const dormir = (s) => new Promise((r) => setTimeout(r, s * 1000));
const MAX_SANS_PROGRES = 3;

/** Consigne d'une session : une seule tranche, sans personne devant l'écran. */
export function consigne(s, moyens) {
  const t = s.tranche;
  const juge = moyens?.evaluateur?.modele;
  return [
    `Pilote automatique appforge : personne n'est devant l'écran. Construis UNE tranche, ${t.id} « ${t.titre} » (essai ${s.palier.essai}/${MAX_ESSAIS}), puis arrête-toi.`,
    s.palier.consigne,
    'Lis `appforge doc procedure-tranche` et suis-la : `appforge taches demarrer`, puis tu joues toi-même le développeur (partie 2), puis tu lances l\'agent plugin-appforge:evaluateur avec seulement l\'identifiant de la tranche (partie 3), AU PREMIER PLAN (`run_in_background: false`) : tu attends son verdict dans ce même tour,' + (juge ? ` en demandant pour lui le modèle « ${juge} »,` : '') + ' puis tu conclus (partie 4) par `appforge taches valider` ou `appforge taches echec`.',
    s.palier.essai > 1 ? `Avant de coder : lis projet/evaluations/${t.id}.md et écris trois lignes de diagnostic de l'échec précédent.` : '',
    'Ne pose aucune question : choisis l\'option raisonnable et note-la dans projet/QUESTIONS.md (« À valider »). Une commande à la fois. Si la cause d\'un échec n\'est pas dans le code (outil absent, réseau refusé, secret manquant, décision de la personne), conclus tout de suite par `appforge taches echec` avec le bon type.',
    'Ne rends jamais la main en « attendant » un agent ou une commande : cette session s\'arrête dès que tu t\'arrêtes, et le travail en arrière-plan serait perdu. Tant que la tranche n\'est conclue ni par `valider` ni par `echec`, continue.',
    'Ne commence pas la tranche suivante. Termine par une ligne : « T-NN validée » ou « T-NN en échec : raison ».',
  ].filter(Boolean).join('\n');
}

function environnement() {
  const env = { ...process.env };
  // Rester sur l'abonnement : une clé API ferait payer à l'usage sans prévenir.
  for (const c of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']) delete env[c];
  // Une session « -p » se termine dès que Claude rend la main : un agent laissé en arrière-plan serait perdu.
  env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS = '1';
  // Passation : une session du pilote se signale. Elle ne change jamais de session d'elle-même (le pilote
  // en ouvre déjà une neuve par tranche) et n'est jamais « réveillée » par une note en attente.
  env.APPFORGE_PILOTE = '1';
  delete env.APPFORGE_ATELIER;
  return env;
}

function lancerSession(s, etat) {
  const fichier = join(dossier, 'sessions', `${new Date().toISOString().replace(/[:.]/g, '-')}-${s.tranche.id}.jsonl`);
  const reglages = join(racine, '.claude', 'settings.json');
  const args = ['-p', consigne(s, moyensPour(s.tranche, s.palier.essai, etat)), '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits'];
  if (existsSync(reglages)) args.push('--settings', reglages); // les permissions ne sont pas conservées d'un lancement à l'autre
  if (!process.env.APPFORGE_PLUGIN_INSTALLE) args.push('--plugin-dir', RACINE_PLUGIN);
  // Modèle et effort : la table du routeur (rôle développeur, taille de la tranche, numéro d'essai, profil du projet).
  const moyens = moyensPour(s.tranche, s.palier.essai, etat);
  const modele = moyens.developpeur.modele || process.env.APPFORGE_MODELE;
  if (modele) args.push('--model', modele);
  if (moyens.developpeur.effort) args.push('--effort', moyens.developpeur.effort);
  const sortie = openSync(fichier, 'w');
  const delai = Number(process.env.APPFORGE_DELAI_SESSION_S || 90 * 60);
  return new Promise((ok) => {
    const p = spawn(process.env.APPFORGE_CLAUDE || 'claude', args, { cwd: racine, env: environnement(), stdio: ['ignore', sortie, sortie] });
    const minuteur = setTimeout(() => p.kill('SIGTERM'), delai * 1000);
    const fin = (code) => {
      clearTimeout(minuteur);
      closeSync(sortie);
      ok({ code, fichier });
    };
    p.on('error', () => fin(127));
    p.on('exit', fin);
    process.once('SIGTERM', () => p.kill('SIGTERM'));
  });
}

async function prevenir(message) {
  noter(message);
  await envoyer(`${lireEtat(racine).nom || 'appforge'} — ${message}`);
}

function finir(raison) {
  const etat = lireEtat(racine);
  etat.pilote = { ...(etat.pilote || {}), actif: false, arret: raison, arrete_le: maintenant() };
  ecrireEtat(racine, etat);
  journal(racine, `Pilote automatique arrêté : ${raison}.`);
  rmSync(F_PID, { force: true });
  rmSync(F_ARRET, { force: true });
}

async function boucle() {
  if (pidEnMarche() && pidEnMarche() !== process.pid) echouer('Un pilote tourne déjà pour ce projet.');
  writeFileSync(F_PID, String(process.pid));
  rmSync(F_ARRET, { force: true });
  const maxSessions = Number(options.sessions || process.env.APPFORGE_MAX_SESSIONS || 20);
  let etat = lireEtat(racine);
  etat.pilote = { actif: true, demarre_le: maintenant(), sessions: 0, max_sessions: maxSessions, attente_jusqu_a: null };
  if (etat.boucle?.active) etat.boucle = { ...etat.boucle, active: false, arret: 'pilote automatique démarré' };
  delete etat.derniere_erreur;
  ecrireEtat(racine, etat);
  journal(racine, `Pilote automatique démarré (${maxSessions} sessions au plus).`);
  // Une note de passation en attente ferait repartir une conversation en même temps que le pilote : on l'abandonne.
  annulerNote(racine, 'le pilote automatique a pris la suite');
  noter(`Démarrage (${maxSessions} sessions au plus).`);

  let sessions = 0;
  let sansProgres = 0;
  let raison = null;
  let arret = null; // ce qui a arrêté le pilote, quand c'est la personne qui est attendue
  while (!raison) {
    if (existsSync(F_ARRET)) {
      raison = 'arrêt demandé';
      break;
    }
    const taches = lireTaches(racine);
    if (!integre(taches)) {
      raison = 'le plan verrouillé a été modifié à la main';
      break;
    }
    const s = suivante(taches);
    const c = compter(taches);
    if (s.action !== 'tranche') {
      arret = s;
      raison = {
        jalon: `étape ${s.jalon?.n} prête à essayer (« ${s.jalon?.nom} ») : ${lireEtat(racine).passation?.accord === true ? 'ouvre Claude Code dans le dossier (./atelier), elle te sera présentée tout de suite' : 'ouvre Claude Code dans le dossier et tape /plugin-appforge:construire'}`,
        humain: s.message,
        bloque: s.message,
        termine: `tout est construit (${c.validee}/${c.total})`,
        plan: 'le plan n\'est pas verrouillé',
      }[s.action] || s.action;
      break;
    }
    if (sessions >= maxSessions) {
      raison = `maximum de ${maxSessions} sessions atteint (${c.validee}/${c.total} tranches validées)`;
      break;
    }
    sessions++;
    const signature = signatureAvancement(taches);
    noter(`Session ${sessions}/${maxSessions} : ${s.tranche.id} « ${s.tranche.titre} », essai ${s.palier.essai}/${MAX_ESSAIS}.`);
    etat = lireEtat(racine);
    etat.pilote = { ...etat.pilote, sessions, tranche: s.tranche.id, attente_jusqu_a: null };
    ecrireEtat(racine, etat);

    const r = await lancerSession(s, etat);
    const a = analyser(readFileSync(r.fichier, 'utf8'));
    if (a.credits) {
      raison = 'la suite consommerait des crédits payants en plus de l\'abonnement : arrêt par prudence';
      break;
    }
    if (a.limite) {
      sessions--; // une session coupée par la limite ne compte pas
      const jusqua = new Date(Date.now() + a.attente_s * 1000);
      const quand = jusqua.toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
      await prevenir(`Limite d'usage atteinte${a.heure_illisible ? ' (heure de retour inconnue, nouvel essai dans 30 min)' : ''}. Reprise automatique ${quand}.`);
      etat = lireEtat(racine);
      etat.pilote = { ...etat.pilote, attente_jusqu_a: jusqua.toISOString() };
      ecrireEtat(racine, etat);
      const pas = Number(process.env.APPFORGE_PAS_ATTENTE_S || 30);
      const facteur = Number(process.env.APPFORGE_FACTEUR_ATTENTE || 1); // tests : accélérer l'attente
      const fin = Date.now() + a.attente_s * 1000 * facteur;
      while (Date.now() < fin && !existsSync(F_ARRET)) await dormir(Math.min(pas, Math.max(0.05, (fin - Date.now()) / 1000)));
      if (!existsSync(F_ARRET)) noter('Fin de l\'attente : reprise.');
      continue;
    }
    const apres = lireTaches(racine);
    const t = apres.tranches.find((x) => x.id === s.tranche.id);
    const nouvelle = signatureAvancement(apres);
    if (nouvelle === signature) {
      sansProgres++;
      noter(`Session sans progrès (${sansProgres}/${MAX_SANS_PROGRES})${a.erreur ? ' : ' + a.erreur : r.code ? ` : code ${r.code}` : ''}.`);
      if (sansProgres >= MAX_SANS_PROGRES) raison = `${MAX_SANS_PROGRES} sessions de suite sans progrès${a.erreur ? ' (' + a.erreur + ')' : ''}`;
      else await dormir(Number(process.env.APPFORGE_PAUSE_ERREUR_S || 60));
      continue;
    }
    sansProgres = 0;
    const cc = compter(apres);
    if (t?.statut === 'validee') await prevenir(`✔ ${t.id} — ${t.titre} (${cc.validee}/${cc.total})`);
    else if (t?.statut === 'bloquee') await prevenir(`✖ ${t.id} bloquée — ${t.titre}. Je continue avec ce qui est faisable.`);
    else noter(`${s.tranche.id} : essai ${t?.essais || '?'} non concluant, nouvel essai.`);
  }
  finir(raison);
  // Passation : quand le pilote s'arrête parce que la personne est attendue, il laisse une note. La prochaine
  // conversation ouverte dans le dossier présente alors la suite d'elle-même, sans commande à taper.
  try {
    if (lireEtat(racine).passation?.accord === true && ['jalon', 'humain', 'bloque'].includes(arret?.action)) {
      const quoi = {
        jalon: [`Le pilote automatique a construit toutes les tranches de l'étape ${arret.jalon?.n}.`, `Le verdict de la personne sur l'étape ${arret.jalon?.n} « ${arret.jalon?.nom} »`, 'jalon'],
        humain: ['Le pilote automatique s\'est arrêté : une tranche attend la personne.', arret.message, 'construction'],
        bloque: ['Le pilote automatique s\'est arrêté : plus aucune tranche n\'est faisable.', 'Ce que la personne veut faire des tranches bloquées', 'construction'],
      }[arret.action];
      ecrireNote(racine, { motif: quoi[2], fait: quoi[0], question: quoi[1], mode: 'clear' });
    }
  } catch {
    /* la note est un confort : son absence ne doit pas faire échouer l'arrêt du pilote */
  }
  await prevenir(`Pilote arrêté : ${raison}.`);
}

switch (commande) {
  case 'boucle':
    await boucle();
    break;
  case 'demarrer': {
    if (pidEnMarche()) echouer(`Le pilote tourne déjà (voir : appforge pilote etat).`);
    const taches = lireTaches(racine);
    if (!taches.verrouille) echouer('Le plan n\'est pas verrouillé : /plugin-appforge:planifier d\'abord.');
    const s = suivante(taches);
    if (s.action !== 'tranche') echouer(`Rien à construire automatiquement pour l'instant : ${s.message || s.action}.`);
    const journalSortie = openSync(F_LOG, 'a');
    const args = [process.argv[1], 'boucle'];
    if (options.sessions) args.push('--sessions', String(options.sessions));
    const p = spawn(process.execPath, args, { cwd: racine, detached: true, stdio: ['ignore', journalSortie, journalSortie] });
    p.unref();
    console.log(`Pilote automatique démarré en arrière-plan (processus ${p.pid}).\nSuivre : appforge pilote journal — Arrêter : appforge pilote arreter`);
    break;
  }
  case 'arreter': {
    const pid = pidEnMarche();
    if (!pid) {
      console.log('Aucun pilote en marche.');
      break;
    }
    writeFileSync(F_ARRET, maintenant());
    if (options['tout-de-suite']) {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        /* déjà arrêté */
      }
      finir('arrêt immédiat demandé');
      console.log('Pilote arrêté tout de suite. La tranche en cours reprendra au prochain lancement.');
    } else console.log('Arrêt demandé : le pilote s\'arrêtera à la fin de la session en cours (quelques minutes). Pour couper tout de suite : appforge pilote arreter --tout-de-suite');
    break;
  }
  case 'etat': {
    const pid = pidEnMarche();
    const p = lireEtat(racine).pilote;
    const c = compter(lireTaches(racine));
    if (pid) console.log(`Pilote en marche (processus ${pid}) : session ${p?.sessions ?? '?'}/${p?.max_sessions ?? '?'}${p?.tranche ? `, tranche ${p.tranche}` : ''}${p?.attente_jusqu_a ? `, en attente de la fin de la limite d'usage jusqu'à ${p.attente_jusqu_a}` : ''}. Tranches validées : ${c.validee}/${c.total}.`);
    else {
      if (p?.actif) finir('le pilote s\'est arrêté de façon inattendue (ordinateur éteint ou processus coupé)');
      console.log(`Pilote à l'arrêt${lireEtat(racine).pilote?.arret ? ' : ' + lireEtat(racine).pilote.arret : ''}. Tranches validées : ${c.validee}/${c.total}.`);
    }
    break;
  }
  case 'journal': {
    const n = Number(options.lignes || 30);
    console.log(existsSync(F_LOG) ? readFileSync(F_LOG, 'utf8').trim().split('\n').slice(-n).join('\n') : 'Pas encore de journal.');
    break;
  }
  default:
    console.log('Usage : appforge pilote demarrer [--sessions 20] | arreter [--tout-de-suite] | etat | journal [--lignes 30]');
    process.exit(commande ? 2 : 0);
}
