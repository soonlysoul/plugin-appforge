#!/usr/bin/env node
// Quel modèle et quel effort pour cette session ?
//   appforge routeur                         montre la table pour le profil du projet
//   appforge routeur --role redacteur        moyens pour un rôle
//   appforge routeur --tranche T-03          moyens (développeur et évaluateur) pour une tranche
//   appforge routeur profil equilibre        choisit le profil du projet : econome | equilibre | qualite
import { analyserArgs, echouer, ecrireEtat, journal, lireEtat, lireTaches, racineOuErreur } from './lib/projet.mjs';
import { choisir, moyensPour, NOMS_PROFIL, PROFILS } from './lib/routeur.mjs';
import { suivante } from './lib/taches.mjs';

const { options, libres } = analyserArgs(process.argv.slice(2));
const racine = racineOuErreur();
const etat = lireEtat(racine);
const profil = etat.plan?.profil || 'equilibre';
const dire = (m) => `${m.modele || 'modèle de la conversation'}${m.effort ? `, effort ${m.effort}` : ''} (${m.raison})`;

if (libres[0] === 'profil') {
  if (!PROFILS.includes(libres[1])) echouer(`Profil attendu : ${PROFILS.join(', ')}.`);
  etat.plan = { ...(etat.plan || {}), profil: libres[1] };
  ecrireEtat(racine, etat);
  journal(racine, `Profil de consommation : ${NOMS_PROFIL[libres[1]]}.`);
  console.log(`Profil : ${NOMS_PROFIL[libres[1]]}.`);
} else if (typeof options.tranche === 'string') {
  const taches = lireTaches(racine);
  const t = taches.tranches.find((x) => x.id === options.tranche);
  if (!t) echouer(`Tranche ${options.tranche} introuvable.`);
  const s = suivante(taches);
  const essai = s.tranche?.id === t.id ? s.palier.essai : (t.essais || 0) + 1;
  console.log(JSON.stringify(moyensPour(t, essai, etat), null, 2));
} else if (typeof options.role === 'string') {
  try {
    console.log(JSON.stringify(choisir({ role: options.role, complexite: Number(options.complexite || 3), essai: Number(options.essai || 1), profil, meilleurAutorise: etat.plan?.meilleur_modele_autorise === true, meilleurModele: etat.plan?.meilleur_modele || null }), null, 2));
  } catch (e) {
    echouer(e.message);
  }
} else {
  const l = [`Profil du projet : ${NOMS_PROFIL[profil]} (changer : appforge routeur profil econome|equilibre|qualite)`, ''];
  const base = { profil, meilleurAutorise: etat.plan?.meilleur_modele_autorise === true, meilleurModele: etat.plan?.meilleur_modele || null };
  l.push(`Développeur, petite tranche   : ${dire(choisir({ role: 'developpeur', complexite: 2, ...base }))}`);
  l.push(`Développeur, tranche plus grosse : ${dire(choisir({ role: 'developpeur', complexite: 5, ...base }))}`);
  l.push(`Développeur, 2e essai          : ${dire(choisir({ role: 'developpeur', essai: 2, ...base }))}`);
  l.push(`Développeur, 3e essai          : ${dire(choisir({ role: 'developpeur', essai: 3, ...base }))}`);
  l.push(`Évaluateur                     : ${dire(choisir({ role: 'evaluateur', complexite: 5, ...base }))}`);
  l.push(`Rédacteur                      : ${dire(choisir({ role: 'redacteur', ...base }))}`);
  l.push(`Analyste                       : ${dire(choisir({ role: 'analyste', ...base }))}`);
  console.log(l.join('\n'));
}
