#!/usr/bin/env node
// Seul moyen de changer le statut d'une tranche. Voir « appforge taches aide ».
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyserArgs, cheminTaches, echouer, ecrireJson, horodatage, journal, lireEtat, ecrireEtat, lireJson, lireTaches, maintenant, racineOuErreur } from './lib/projet.mjs';
import { moyensPour } from './lib/routeur.mjs';
import { compter, empreinte, integre, suivante, suiteApresEchec, verifierPlan, MAX_ESSAIS } from './lib/taches.mjs';

const AIDE = `Usage : appforge taches <commande>
  liste                         toutes les tranches et leur statut
  suivante                      que faire maintenant (JSON)
  montrer T-01                  détail d'une tranche (JSON)
  verifier                      contrôle la forme du plan
  verrouiller                   fige le plan (après accord de l'utilisateur)
  demarrer T-01                 passe la tranche « en cours »
  valider T-01                  relance la preuve, exige le rapport d'évaluation accepté et les mutants détectés
  valider T-01 --humain         pour une tranche de type « humain », une fois l'action faite par l'utilisateur
  echec T-01 --type code|environnement|secret|decision --raison "…"
  bloquer T-01 --raison "…"     blocage direct
  debloquer T-01                remet une tranche bloquée « à faire » (compteur d'essais remis à zéro)
  accord T-01                   l'utilisateur accepte la dépense de cette tranche
  annuler-travail T-01          met de côté (git stash) le code non terminé de la tranche
  jalon-valider N               l'utilisateur a essayé et accepté le jalon N
  ajouter fichier.json          ajoute des tranches ou des jalons à un plan verrouillé (modification)
  integrite                     vérifie que le plan verrouillé n'a pas été modifié à la main`;

const [commande, ...reste] = process.argv.slice(2);
const { options, libres } = analyserArgs(reste);
if (!commande || commande === 'aide') {
  console.log(AIDE);
  process.exit(0);
}

const racine = racineOuErreur();
const fichier = cheminTaches(racine);
let taches;
try {
  taches = lireTaches(racine);
} catch (e) {
  echouer(e.message);
}

const sortie = (objet) => console.log(JSON.stringify(objet, null, 2));
const enregistrer = () => ecrireJson(fichier, taches);
/** Enregistre dans git l'état du projet (dossier projet/ seulement) : rapport, statut, journal. Sans effet hors git. */
const enregistrerEtat = (message) => {
  if (!dansGit()) return;
  git('add', '--', 'projet');
  git('commit', '-q', '-m', message, '--', 'projet');
};
const exigerIntegrite = () => {
  if (!integre(taches)) echouer("projet/taches.json a été modifié à la main après le verrouillage du plan. Restaure-le avec git (git checkout projet/taches.json) ou refais « appforge taches verrouiller » avec l'accord de l'utilisateur.", 3);
};
const trouver = (id) => {
  if (!id) echouer('Indique le numéro de la tranche, par exemple T-01.');
  const t = taches.tranches.find((x) => x.id === id);
  if (!t) echouer(`Tranche ${id} introuvable.`);
  return t;
};
const git = (...args) => spawnSync('git', args, { cwd: racine, encoding: 'utf8' });
const dansGit = () => git('rev-parse', '--is-inside-work-tree').status === 0;

function ajouterBlocage(t, raison, type) {
  const f = join(racine, 'projet', 'BLOCAGES.md');
  if (!existsSync(f)) writeFileSync(f, '# Blocages\n\nProblèmes que Claude n\'a pas pu résoudre seul.\n');
  appendFileSync(f, `\n## ${t.id} — ${t.titre}\n- Date : ${horodatage()}\n- Type : ${type}\n- Essais : ${t.essais || 0}\n- Raison : ${raison}\n- Statut : ouvert\n`);
}

function majJalons() {
  for (const j of taches.jalons) {
    const duJalon = taches.tranches.filter((t) => t.jalon === j.n);
    if (j.statut === 'valide') continue;
    if (duJalon.length && duJalon.every((t) => t.statut === 'validee')) j.statut = 'atteint';
    else if (duJalon.some((t) => t.statut !== 'a_faire')) j.statut = 'en_cours';
    else j.statut = 'a_faire';
  }
}

switch (commande) {
  case 'liste': {
    const c = compter(taches);
    console.log(`Plan ${taches.verrouille ? 'verrouillé' : 'non verrouillé'} — ${c.validee}/${c.total} tranches validées`);
    for (const j of [...taches.jalons].sort((a, b) => a.n - b.n)) {
      console.log(`\nJalon ${j.n} « ${j.nom} » — ${j.statut || 'a_faire'}`);
      for (const t of taches.tranches.filter((x) => x.jalon === j.n)) {
        const extra = [t.type, t.essais ? `essais : ${t.essais}` : '', (t.dependances || []).length ? `après ${t.dependances.join(', ')}` : ''].filter(Boolean).join(' ; ');
        console.log(`  ${t.id}  [${t.statut}]  ${t.titre}  (${extra})`);
      }
    }
    break;
  }
  case 'suivante':
    exigerIntegrite();
    {
      const s = suivante(taches);
      // Modèle et effort conseillés pour cette tranche (voir « appforge routeur »).
      if (s.action === 'tranche') s.moyens = moyensPour(s.tranche, s.palier.essai, lireEtat(racine));
      sortie(s);
    }
    break;
  case 'montrer':
    sortie(trouver(libres[0]));
    break;
  case 'verifier': {
    const pb = verifierPlan(taches);
    if (pb.length) {
      console.log('Problèmes dans le plan :\n' + pb.map((p) => '- ' + p).join('\n'));
      process.exit(1);
    }
    console.log(`Plan correct : ${taches.jalons.length} jalon(s), ${taches.tranches.length} tranche(s).`);
    break;
  }
  case 'verrouiller': {
    const pb = verifierPlan(taches);
    if (pb.length) echouer('Le plan ne peut pas être verrouillé :\n' + pb.map((p) => '- ' + p).join('\n'));
    for (const t of taches.tranches) {
      t.statut ||= 'a_faire';
      t.essais ||= 0;
    }
    for (const j of taches.jalons) j.statut ||= 'a_faire';
    taches.verrouille = true;
    taches.empreinte = empreinte(taches);
    taches.verrouille_le = maintenant();
    enregistrer();
    journal(racine, `Plan verrouillé : ${taches.jalons.length} jalon(s), ${taches.tranches.length} tranche(s).`);
    console.log(`Plan verrouillé (${taches.tranches.length} tranches). Seuls les statuts changeront désormais.`);
    break;
  }
  case 'integrite':
    if (!integre(taches)) echouer('Le plan verrouillé a été modifié à la main.', 3);
    console.log(taches.verrouille ? 'Plan verrouillé et intact.' : 'Plan non verrouillé.');
    break;
  case 'demarrer': {
    exigerIntegrite();
    if (!taches.verrouille) echouer("Le plan n'est pas verrouillé : termine /plugin-appforge:planifier d'abord.");
    const t = trouver(libres[0]);
    if (t.statut === 'validee') echouer(`${t.id} est déjà validée.`);
    if (t.statut === 'bloquee') echouer(`${t.id} est bloquée (voir projet/BLOCAGES.md). Utilise « appforge taches debloquer ${t.id} » si le problème est levé.`);
    const manquantes = (t.dependances || []).filter((d) => trouver(d).statut !== 'validee');
    if (manquantes.length) echouer(`${t.id} dépend de ${manquantes.join(', ')}, pas encore validée(s).`);
    const autre = taches.tranches.find((x) => x.statut === 'en_cours' && x.id !== t.id);
    if (autre) echouer(`La tranche ${autre.id} est déjà en cours. Une seule tranche à la fois.`);
    if (t.statut === 'en_cours' && t.essai_ouvert) {
      console.log(`Reprise de ${t.id}, essai ${t.essais}/${MAX_ESSAIS} (déjà en cours).`);
      break;
    }
    t.statut = 'en_cours';
    t.essais = (t.essais || 0) + 1;
    t.essai_ouvert = true;
    t.demarre_le = maintenant();
    if (t.essais === 1 && dansGit()) t.commit_depart = git('rev-parse', 'HEAD').stdout.trim() || null;
    majJalons();
    enregistrer();
    journal(racine, `${t.id} démarrée (essai ${t.essais}/${MAX_ESSAIS}) : ${t.titre}`);
    console.log(`${t.id} en cours, essai ${t.essais}/${MAX_ESSAIS}.`);
    break;
  }
  case 'valider': {
    exigerIntegrite();
    const t = trouver(libres[0]);
    if (t.statut === 'validee') {
      console.log(`${t.id} est déjà validée.`);
      break;
    }
    if (t.type === 'humain') {
      if (!options.humain) echouer(`${t.id} est une action à faire par l'utilisateur. Une fois qu'il confirme l'avoir faite : appforge taches valider ${t.id} --humain`);
    } else {
      if (t.statut !== 'en_cours') echouer(`${t.id} n'est pas en cours (statut : ${t.statut}). Commence par « appforge taches demarrer ${t.id} ».`);
      // 1. La preuve : la commande doit réussir maintenant.
      console.error(`Preuve : ${t.preuve}`);
      const r = spawnSync(t.preuve, { cwd: racine, shell: true, encoding: 'utf8', timeout: 20 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
      if (r.status !== 0) {
        const fin = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-25).join('\n');
        echouer(`Validation refusée : la preuve a échoué (code ${r.status ?? 'délai dépassé'}).\n--- fin de la sortie ---\n${fin}`, 4);
      }
      // 2. Le rapport de l'évaluateur, écrit pendant cet essai, avec un verdict accepté.
      const rapport = join(racine, 'projet', 'evaluations', `${t.id}.md`);
      if (!existsSync(rapport)) echouer(`Validation refusée : pas de rapport d'évaluation (projet/evaluations/${t.id}.md). L'agent évaluateur doit examiner la tranche.`, 5);
      if (t.demarre_le && statSync(rapport).mtimeMs < Date.parse(t.demarre_le)) echouer(`Validation refusée : le rapport d'évaluation date d'avant cet essai. L'évaluateur doit repasser.`, 5);
      const texte = readFileSync(rapport, 'utf8');
      const verdict = /^\s*(?:[-*]\s*)?\**Verdict\**\s*:\s*\**\s*(accept[ée]e?|refus[ée]e?)/im.exec(texte);
      if (!verdict) echouer(`Validation refusée : le rapport ne contient pas de ligne « Verdict : accepté » ou « Verdict : refusé ».`, 5);
      if (!/^accept/i.test(verdict[1])) echouer(`Validation refusée : l'évaluateur a refusé la tranche. Lis projet/evaluations/${t.id}.md, puis « appforge taches echec ${t.id} --type code --raison "…" ».`, 5);
      // 3. Les mutants : si l'évaluateur en a écrit, chacun doit avoir été détecté par les tests.
      const fm = join(racine, 'projet', 'evaluations', `${t.id}.mutants.json`);
      if (existsSync(fm)) {
        const m = lireJson(fm);
        const liste = m.mutants || [];
        const rates = liste.filter((x) => x.detecte !== true);
        if (rates.length) echouer(`Validation refusée : ${rates.length} erreur(s) volontaire(s) non détectée(s) par les tests (${rates.map((x) => x.id).join(', ')}). Lance « appforge mutants ${t.id} » ; si un mutant survit, les tests sont à renforcer.`, 6);
      }
    }
    t.statut = 'validee';
    t.essai_ouvert = false;
    t.valide_le = maintenant();
    majJalons();
    enregistrer();
    journal(racine, `${t.id} validée : ${t.titre}`);
    enregistrerEtat(`${t.id} validée : rapport et état`);
    const s = suivante(taches);
    console.log(`${t.id} validée.` + (s.action === 'jalon' ? ` ${s.message}` : ''));
    break;
  }
  case 'echec': {
    exigerIntegrite();
    const t = trouver(libres[0]);
    if (t.statut !== 'en_cours') echouer(`${t.id} n'est pas en cours.`);
    const type = options.type;
    const raison = typeof options.raison === 'string' ? options.raison : '';
    if (!type || !raison) echouer('Indique --type (code, environnement, secret, decision) et --raison "…".');
    let suite;
    try {
      suite = suiteApresEchec(t, type);
    } catch (e) {
      echouer(e.message);
    }
    t.essai_ouvert = false;
    t.historique = [...(t.historique || []), { essai: t.essais, date: maintenant(), type, raison }];
    if (suite.suite === 'bloquee') {
      t.statut = 'bloquee';
      ajouterBlocage(t, `${raison} (${suite.raison})`, type);
      journal(racine, `${t.id} bloquée : ${raison}`);
    } else {
      journal(racine, `${t.id} : essai ${t.essais} échoué (${raison}) ; nouvel essai prévu.`);
    }
    majJalons();
    enregistrer();
    enregistrerEtat(`${t.id} : essai ${t.essais} ${suite.suite === 'bloquee' ? 'bloquée' : 'échoué'}`);
    sortie({ tranche: t.id, ...suite, prochaine: suivante(taches) });
    break;
  }
  case 'bloquer': {
    exigerIntegrite();
    const t = trouver(libres[0]);
    const raison = typeof options.raison === 'string' ? options.raison : '';
    if (!raison) echouer('Indique --raison "…".');
    if (t.statut === 'validee') echouer(`${t.id} est déjà validée.`);
    t.statut = 'bloquee';
    t.essai_ouvert = false;
    ajouterBlocage(t, raison, options.type || 'decision');
    majJalons();
    enregistrer();
    journal(racine, `${t.id} bloquée : ${raison}`);
    sortie({ tranche: t.id, suite: 'bloquee', prochaine: suivante(taches) });
    break;
  }
  case 'debloquer': {
    exigerIntegrite();
    const t = trouver(libres[0]);
    if (t.statut !== 'bloquee') echouer(`${t.id} n'est pas bloquée.`);
    t.statut = 'a_faire';
    t.essais = 0;
    t.essai_ouvert = false;
    majJalons();
    enregistrer();
    journal(racine, `${t.id} débloquée.`);
    console.log(`${t.id} remise « à faire ». Pense à marquer le blocage « résolu » dans projet/BLOCAGES.md.`);
    break;
  }
  case 'accord': {
    exigerIntegrite();
    const t = trouver(libres[0]);
    t.accord_depense = true;
    enregistrer();
    journal(racine, `${t.id} : dépense acceptée par l'utilisateur (${t.depense}).`);
    console.log(`Dépense acceptée pour ${t.id}.`);
    break;
  }
  case 'annuler-travail': {
    const t = trouver(libres[0]);
    if (!dansGit()) echouer("Ce projet n'est pas suivi par git : rien n'a été mis de côté.");
    const r = git('stash', 'push', '--include-untracked', '-m', `appforge ${t.id} abandonnée`, '--', '.', ':(exclude)projet');
    const rien = /No local changes/i.test(r.stdout + r.stderr);
    if (r.status !== 0 && !rien) echouer('git stash a échoué : ' + (r.stderr || r.stdout));
    journal(racine, `${t.id} : travail non terminé mis de côté (git stash).`);
    console.log(rien ? 'Aucun changement à mettre de côté.' : `Travail de ${t.id} mis de côté (récupérable avec « git stash list »).`);
    break;
  }
  case 'jalon-valider': {
    exigerIntegrite();
    const n = Number(libres[0]);
    const j = taches.jalons.find((x) => x.n === n);
    if (!j) echouer(`Jalon ${libres[0]} introuvable.`);
    const reste = taches.tranches.filter((t) => t.jalon === n && t.statut !== 'validee');
    if (reste.length) echouer(`Le jalon ${n} n'est pas atteint : ${reste.map((t) => t.id).join(', ')} non validée(s).`);
    j.statut = 'valide';
    j.valide_le = maintenant();
    enregistrer();
    const etat = lireEtat(racine);
    const s = suivante(taches);
    etat.etape = s.action === 'termine' ? 'termine' : 'construction';
    ecrireEtat(racine, etat);
    let tag = dansGit() ? `appforge-jalon-${n}` : '';
    journal(racine, `Jalon ${n} « ${j.nom} » validé par l'utilisateur.${tag ? ` Point de retour : ${tag}.` : ''}`);
    if (tag) {
      // Le point de retour doit contenir l'état « jalon validé » : on enregistre d'abord, on étiquette ensuite.
      git('add', '-A');
      git('commit', '-m', `Jalon ${n} validé : ${j.nom}`);
      if (git('tag', '-f', tag).status !== 0) tag = '';
    }
    console.log(`Jalon ${n} validé.${tag ? ` Point de retour créé : ${tag}.` : ''} ${s.action === 'termine' ? 'Tous les jalons sont validés.' : 'Suite : ' + (s.message || `tranche ${s.tranche?.id}`)}`);
    break;
  }
  case 'ajouter': {
    exigerIntegrite();
    if (!libres[0]) echouer('Indique le fichier JSON contenant { "jalons": [...], "tranches": [...] }.');
    let ajout;
    try {
      ajout = lireJson(libres[0]);
    } catch (e) {
      echouer(e.message);
    }
    const copie = structuredClone(taches);
    for (const j of ajout.jalons || []) {
      if (copie.jalons.some((x) => x.n === j.n)) echouer(`Le jalon ${j.n} existe déjà.`);
      copie.jalons.push({ ...j, statut: 'a_faire' });
    }
    for (const t of ajout.tranches || []) {
      if (copie.tranches.some((x) => x.id === t.id)) echouer(`La tranche ${t.id} existe déjà : un plan verrouillé ne se réécrit pas, on ajoute seulement.`);
      const j = copie.jalons.find((x) => x.n === t.jalon);
      if (j && j.statut === 'valide') j.statut = 'en_cours';
      copie.tranches.push({ ...t, statut: 'a_faire', essais: 0 });
    }
    const pb = verifierPlan(copie);
    if (pb.length) echouer('Ajout refusé :\n' + pb.map((p) => '- ' + p).join('\n'));
    taches = copie;
    majJalons();
    if (taches.verrouille) taches.empreinte = empreinte(taches);
    enregistrer();
    journal(racine, `Plan complété : ${(ajout.tranches || []).map((t) => t.id).join(', ') || 'aucune tranche'}${(ajout.jalons || []).length ? ` ; jalon(s) ${ajout.jalons.map((j) => j.n).join(', ')}` : ''}.`);
    console.log(`Ajouté : ${(ajout.tranches || []).length} tranche(s), ${(ajout.jalons || []).length} jalon(s).`);
    break;
  }
  default:
    echouer(`Commande inconnue : ${commande}\n${AIDE}`, 2);
}
