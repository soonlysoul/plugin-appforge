#!/usr/bin/env node
// Revenir à une étape validée (point de retour créé par « appforge taches jalon-valider »).
//   appforge annuler apercu [--vers N]      ce qui serait perdu, sans rien toucher
//   appforge annuler appliquer [--vers N]   revient au point de retour (après accord de l'utilisateur)
// Rien n'est détruit pour de bon : l'état actuel reste sous une étiquette « appforge-avant-annulation-… »
// et le travail non enregistré est mis de côté (git stash).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyserArgs, echouer, ecrireEtat, journal, lireEtat, lireTaches, racineOuErreur } from './lib/projet.mjs';

const [commande, ...reste] = process.argv.slice(2);
const { options } = analyserArgs(reste);
const racine = racineOuErreur();
const git = (...args) => spawnSync('git', args, { cwd: racine, encoding: 'utf8' });
const sortie = (...args) => git(...args).stdout.trim();

if (git('rev-parse', '--is-inside-work-tree').status !== 0) echouer("Ce projet n'est pas suivi par git : impossible de revenir en arrière.");
const tags = sortie('tag', '--list', 'appforge-jalon-*').split('\n').filter(Boolean).map((t) => ({ tag: t, n: Number(t.replace('appforge-jalon-', '')) })).sort((a, b) => a.n - b.n);
if (!tags.length) echouer("Aucune étape n'a encore été validée : il n'y a pas de point de retour. Pour abandonner seulement le morceau en cours : appforge taches annuler-travail T-NN.", 3);
const cible = options.vers ? tags.find((t) => t.n === Number(options.vers)) : tags.at(-1);
if (!cible) echouer(`Pas de point de retour pour l'étape ${options.vers}. Disponibles : ${tags.map((t) => t.n).join(', ')}.`, 3);

function apercu() {
  const commits = sortie('log', '--format=%s', `${cible.tag}..HEAD`).split('\n').filter(Boolean);
  const fichiers = sortie('diff', '--stat', `${cible.tag}..HEAD`).split('\n').filter(Boolean);
  const nonEnregistres = sortie('status', '--porcelain').split('\n').filter(Boolean);
  let avant = { tranches: [] };
  try {
    avant = JSON.parse(sortie('show', `${cible.tag}:projet/taches.json`));
  } catch {
    /* pas de plan à ce moment-là */
  }
  const maintenant = lireTaches(racine);
  const statutAvant = new Map((avant.tranches || []).map((t) => [t.id, t.statut]));
  const perdues = maintenant.tranches.filter((t) => t.statut === 'validee' && statutAvant.get(t.id) !== 'validee');
  const retirees = maintenant.tranches.filter((t) => !statutAvant.has(t.id));
  const jalonsPerdus = tags.filter((t) => t.n > cible.n).map((t) => t.n);
  return { cible, commits, fichiers, nonEnregistres, perdues, retirees, jalonsPerdus, date: sortie('log', '-1', '--format=%cd', '--date=format:%d/%m/%Y %H:%M', cible.tag) };
}

if (commande === 'apercu') {
  const a = apercu();
  const l = [`Point de retour : étape ${a.cible.n}, validée le ${a.date}.`];
  if (!a.commits.length && !a.nonEnregistres.length) l.push("Rien n'a changé depuis : il n'y a rien à annuler.");
  else {
    l.push('', 'Ce qui serait défait :');
    if (a.perdues.length) l.push(`- ${a.perdues.length} morceau(x) construit(s) et validé(s) depuis : ` + a.perdues.map((t) => `${t.id} « ${t.titre} »`).join(' ; '));
    if (a.retirees.length) l.push(`- ${a.retirees.length} morceau(x) ajouté(s) au plan depuis (modifications demandées) : ` + a.retirees.map((t) => `${t.id} « ${t.titre} »`).join(' ; '));
    if (a.jalonsPerdus.length) l.push(`- la validation de l'étape ${a.jalonsPerdus.join(', ')}`);
    if (a.commits.length) l.push(`- ${a.commits.length} enregistrement(s) : ` + a.commits.slice(0, 8).join(' ; ') + (a.commits.length > 8 ? ' ; …' : ''));
    if (a.fichiers.length) l.push('- ' + a.fichiers.at(-1).trim());
    if (a.nonEnregistres.length) l.push(`- ${a.nonEnregistres.length} fichier(s) modifié(s) mais pas encore enregistré(s) (mis de côté, récupérables)`);
    l.push('', "Les données saisies dans l'application (base de données locale) ne sont pas touchées.", 'Rien n\'est supprimé définitivement : l\'état actuel sera gardé sous une étiquette de secours.');
  }
  console.log(l.join('\n'));
} else if (commande === 'appliquer') {
  const pid = join(racine, 'projet', 'journal', 'pilote.pid');
  if (existsSync(pid)) {
    try {
      process.kill(Number(readFileSync(pid, 'utf8')), 0);
      echouer('Le pilote automatique tourne : arrête-le d\'abord (appforge pilote arreter).');
    } catch (e) {
      if (e.code !== 'ESRCH') throw e;
    }
  }
  const a = apercu();
  const secours = `appforge-avant-annulation-${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}`;
  if (a.nonEnregistres.length) {
    const r = git('stash', 'push', '--include-untracked', '-m', `appforge : travail en cours avant retour à l'étape ${cible.n}`);
    if (r.status !== 0) echouer('Impossible de mettre de côté le travail en cours : ' + (r.stderr || r.stdout));
  }
  if (git('tag', secours).status !== 0) echouer('Impossible de créer l\'étiquette de secours : rien n\'a été annulé.');
  const r = git('reset', '--hard', cible.tag);
  if (r.status !== 0) echouer('Le retour en arrière a échoué : ' + (r.stderr || r.stdout));
  for (const t of tags.filter((t) => t.n > cible.n)) git('tag', '-d', t.tag);
  const etat = lireEtat(racine);
  delete etat.boucle;
  delete etat.pilote;
  // Une note de passation en attente parlerait d'un état qui n'existe plus : on l'abandonne.
  if (etat.passation?.note?.statut === 'en_attente') Object.assign(etat.passation.note, { statut: 'annulee', annulee_le: new Date().toISOString(), raison: `retour à l'étape ${cible.n}` });
  if (etat.passation?.point) delete etat.passation.point;
  ecrireEtat(racine, etat);
  journal(racine, `Retour à l'étape ${cible.n} (validée le ${a.date}). État précédent gardé sous l'étiquette ${secours}.`);
  git('add', '-A');
  git('commit', '-m', `Retour à l'étape ${cible.n}`);
  console.log(`Retour à l'étape ${cible.n} effectué.\nL'état d'avant est gardé sous l'étiquette « ${secours} »${a.nonEnregistres.length ? ' et le travail non enregistré est mis de côté (git stash list)' : ''}.`);
} else {
  console.log('Usage : appforge annuler apercu [--vers N] | appliquer [--vers N]');
  process.exit(commande ? 2 : 0);
}
