#!/usr/bin/env node
// Lit et écrit projet/etat.json. Voir « appforge etat aide ».
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { analyserArgs, cheminEtat, echouer, ecrireEtat, ecrireJson, journal, lireEtat, MODELES, racineOuErreur, trouverRacine } from './lib/projet.mjs';
import { ETAPES, etatInitial, resume, situation } from './lib/etat.mjs';
import { estProvisoire, poserRegle } from './lib/passation.mjs';

const AIDE = `Usage : appforge etat <commande>
  init [--nom "Nom"]        crée le dossier projet/ dans le dossier courant (sans rien écraser)
  resume                    où en est le projet, en quelques lignes
  situation                 la même chose en JSON détaillé
  lire [chemin]             affiche l'état, ou une valeur (ex. : interview.reponses)
  ecrire <chemin> <valeur>  modifie une valeur (JSON si possible, sinon texte)
  etape <nom>               change d'étape : ${ETAPES.join(', ')}
  modele <fichier>          copie un modèle dans le projet s'il n'existe pas (ex. : BRIEF.md, AGENTS.md)
  modeles                   liste les modèles disponibles
  boucle demarrer|arreter|etat   boucle de construction interactive (voir /plugin-appforge:construire)`;

const [commande, ...reste] = process.argv.slice(2);
const { options, libres } = analyserArgs(reste);

function lister(dossier, prefixe = '') {
  const res = [];
  for (const f of readdirSync(dossier)) {
    const p = join(dossier, f);
    if (statSync(p).isDirectory()) res.push(...lister(p, prefixe + f + '/'));
    else res.push(prefixe + f);
  }
  return res;
}

/** Où va un modèle : ceux de templates/projet/ vont dans projet/, les autres à la racine. */
function destination(racine, nom) {
  if (existsSync(join(MODELES, 'projet', nom))) return [join(MODELES, 'projet', nom), join(racine, 'projet', nom)];
  // Fichiers propres à une stack : templates/stacks/<stack>/<fichier> → <fichier> à la racine du projet.
  const stack = /^stacks\/[a-z0-9-]+\/(.+)$/.exec(nom);
  if (stack && existsSync(join(MODELES, nom))) return [join(MODELES, nom), join(racine, stack[1])];
  const comprendre = /^comprendre\/([a-z-]+\.md)$/.exec(nom);
  if (comprendre && existsSync(join(MODELES, nom))) return [join(MODELES, nom), join(racine, 'docs', 'comprendre', comprendre[1])];
  if (existsSync(join(MODELES, nom))) {
    const cible = { 'settings.json': '.claude/settings.json', 'gitignore': '.gitignore', 'env.example': '.env.example', 'dependency-cruiser.cjs': '.dependency-cruiser.cjs' }[nom] || nom;
    return [join(MODELES, nom), join(racine, cible)];
  }
  return null;
}

function naviguer(objet, chemin) {
  return chemin.split('.').reduce((o, k) => (o == null ? undefined : o[k]), objet);
}

switch (commande) {
  case undefined:
  case 'aide':
    console.log(AIDE);
    break;
  case 'init': {
    const racine = process.cwd();
    if (existsSync(cheminEtat(racine))) {
      console.log('Ce dossier est déjà un projet appforge.\n' + resume(racine));
      break;
    }
    const parent = trouverRacine(dirname(racine));
    if (parent) echouer(`Ce dossier est à l'intérieur d'un autre projet appforge (${parent}).`);
    mkdirSync(join(racine, 'projet'), { recursive: true });
    const nom = typeof options.nom === 'string' ? options.nom : '';
    ecrireJson(cheminEtat(racine), etatInitial(nom));
    for (const f of ['PROGRESSION.md', 'QUESTIONS.md', 'BLOCAGES.md', 'taches.json']) {
      const [src, dst] = destination(racine, f);
      if (!existsSync(dst)) copyFileSync(src, dst);
    }
    // Autorisations minimales pour que l'interview ne demande pas une permission à chaque réponse enregistrée.
    // Le réglage complet (bac à sable compris) est fait plus tard par /plugin-appforge:planifier.
    const reglages = join(racine, '.claude', 'settings.json');
    if (!existsSync(reglages)) ecrireJson(reglages, { permissions: { allow: ['Bash(appforge *)', 'Edit(/projet/**)'] } });
    journal(racine, `Projet créé${nom ? ` : ${nom}` : ''}.`);
    console.log(`Projet appforge créé dans ${racine}/projet`);
    break;
  }
  case 'resume':
    console.log(resume(racineOuErreur()));
    break;
  case 'situation': {
    const s = situation(racineOuErreur());
    console.log(JSON.stringify({ etape: s.etat.etape, nom: s.etat.nom, type: s.etat.type, stack: s.etat.stack, compte: s.compte, jalon: s.jalon, suivante: s.suivante, prochaine: s.prochaine, questions: s.questions, blocages: s.blocages, plan_intact: s.integre }, null, 2));
    break;
  }
  case 'lire': {
    const etat = lireEtat(racineOuErreur());
    const v = libres[0] ? naviguer(etat, libres[0]) : etat;
    console.log(typeof v === 'string' ? v : JSON.stringify(v ?? null, null, 2));
    break;
  }
  case 'ecrire': {
    const racine = racineOuErreur();
    const [chemin, ...morceaux] = libres;
    if (!chemin || morceaux.length === 0) echouer('Usage : appforge etat ecrire <chemin> <valeur>');
    const brut = morceaux.join(' ');
    let valeur;
    try {
      valeur = JSON.parse(brut);
    } catch {
      valeur = brut;
    }
    if (chemin === 'etape' && !ETAPES.includes(valeur)) echouer(`Étape inconnue : ${valeur} (attendu : ${ETAPES.join(', ')})`);
    const etat = lireEtat(racine);
    const cles = chemin.split('.');
    let o = etat;
    for (const k of cles.slice(0, -1)) {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
      o = o[k];
    }
    o[cles.at(-1)] = valeur;
    ecrireEtat(racine, etat);
    console.log(`${chemin} = ${JSON.stringify(valeur)}`);
    break;
  }
  case 'etape': {
    const racine = racineOuErreur();
    const nom = libres[0];
    if (!ETAPES.includes(nom)) echouer(`Étape inconnue : ${nom} (attendu : ${ETAPES.join(', ')})`);
    const etat = lireEtat(racine);
    const avant = etat.etape;
    etat.etape = nom;
    ecrireEtat(racine, etat);
    if (avant !== nom) journal(racine, `Étape : ${avant} → ${nom}.`);
    console.log(`Étape : ${nom}`);
    break;
  }
  case 'modele': {
    const racine = racineOuErreur();
    const nom = libres[0];
    if (!nom || nom.includes('..')) echouer('Usage : appforge etat modele <fichier> (voir « appforge etat modeles »)');
    const d = destination(racine, nom);
    if (!d) echouer(`Modèle inconnu : ${nom}. Liste : appforge etat modeles`);
    const [src, dst] = d;
    // AGENTS.md provisoire (créé avant le plan pour porter la règle de passation) : le modèle complet le remplace.
    const provisoire = nom === 'AGENTS.md' && estProvisoire(dst);
    if (existsSync(dst) && !provisoire) {
      console.log(`Déjà présent, non modifié : ${dst}`);
      break;
    }
    mkdirSync(dirname(dst), { recursive: true });
    if (statSync(src).isDirectory()) cpSync(src, dst, { recursive: true });
    else copyFileSync(src, dst);
    if (nom === 'AGENTS.md' && lireEtat(racine).passation?.accord === true) poserRegle(racine);
    console.log(`Créé depuis le modèle : ${dst}`);
    break;
  }
  case 'boucle': {
    // Boucle de construction interactive : le hook Stop relance Claude tant qu'elle est active.
    const racine = racineOuErreur();
    const etat = lireEtat(racine);
    const action = libres[0];
    if (action === 'demarrer' && etat.boucle?.active && etat.boucle.passation) {
      // La boucle a changé de main lors d'une passation : la session neuve la reprend telle quelle.
      // Ses compteurs ne repartent pas de zéro : les plafonds valent pour toute la construction.
      const { passation: _passee, ...reste } = etat.boucle;
      const session = typeof options.session === 'string' && !options.session.includes('CLAUDE_SESSION_ID') ? options.session : null;
      etat.boucle = { ...reste, session_id: session };
      ecrireEtat(racine, etat);
      journal(racine, `Boucle de construction reprise après une passation (relance ${etat.boucle.iterations || 0}/${etat.boucle.max_iterations}).`);
      console.log(`Boucle de construction déjà active, reprise après une passation (relance ${etat.boucle.iterations || 0}/${etat.boucle.max_iterations}).`);
    } else if (action === 'demarrer') {
      const max = Number(options.max || 10);
      etat.boucle = { active: true, session_id: typeof options.session === 'string' && !options.session.includes('CLAUDE_SESSION_ID') ? options.session : null, iterations: 0, max_iterations: Number.isInteger(max) && max > 0 ? max : 10, sans_progres: 0, signature: null, demarree_le: new Date().toISOString() };
      ecrireEtat(racine, etat);
      journal(racine, `Boucle de construction démarrée (${etat.boucle.max_iterations} relances au plus).`);
      console.log(`Boucle de construction active (${etat.boucle.max_iterations} relances au plus).`);
    } else if (action === 'arreter') {
      const raison = typeof options.raison === 'string' ? options.raison : "arrêt demandé";
      if (etat.boucle?.active) {
        etat.boucle = { ...etat.boucle, active: false, arret: raison };
        ecrireEtat(racine, etat);
        journal(racine, `Boucle de construction arrêtée : ${raison}.`);
      }
      console.log('Boucle de construction arrêtée.');
    } else if (action === 'etat' || action === undefined) {
      console.log(JSON.stringify(etat.boucle ?? null, null, 2));
    } else echouer('Usage : appforge etat boucle demarrer [--session id] [--max 10] | arreter [--raison "…"] | etat');
    break;
  }
  case 'modeles':
    console.log(lister(MODELES).join('\n'));
    console.log(`\nDossier des modèles : ${MODELES}`);
    break;
  default:
    echouer(`Commande inconnue : ${commande}\n${AIDE}`, 2);
}
