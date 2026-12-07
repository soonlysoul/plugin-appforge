#!/usr/bin/env node
// Preuve d'un essai réel de passation. Lit, dans un projet appforge, la trace des passations
// (projet/journal/passations.jsonl) et l'enregistrement de chaque session neuve, et vérifie pour
// chaque passation :
//   1. la note a été écrite AVANT la fin de l'ancienne session ;
//   2. la session qui reprend est une AUTRE session ;
//   3. la session neuve lance « appforge passation reprendre » d'elle-même ; avant cela, elle n'a fait que
//      lire (vérifier que la règle et la note existent dans les fichiers), rien d'autre ;
//   4. aucun message de la personne entre le démarrage de la session neuve et cette commande ;
//   5. une longue attente entre la réouverture par le lanceur et le démarrage de la session est comptée comme
//      un geste : Claude Code attendait une réponse (sa question « dossier de confiance »).
// Usage : node tests/reel/preuve.mjs <dossier du projet | fichier de trace> [--etape 1] [--construction 1] [--sans-geste]
//   --etape N / --construction N : nombre minimum de passations réussies de chaque sorte
//   --sans-geste : échoue aussi si une passation a demandé /clear
// Sortie : un compte rendu lisible ; code 0 si tout est prouvé, 1 sinon.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const lireJsonl = (f) =>
  readFileSync(f, 'utf8')
    .split('\n')
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

const LECTURE = /^(pwd|ls|cat|echo|head|tail|wc|stat|file|grep|find|true|test|\[|for|do|done|then|fi|if|appforge (etat (resume|lire|situation)|passation (lire|etat|mesure)|doc)|git (status|log|diff|show))(\s|$)/;

// « sed -n 'ADRESSE[,ADRESSE]p' » : n'affiche que des lignes. Toute autre forme de sed est comptée comme autre chose.
const ADRESSE = String.raw`(?:\d+|\$|\/(?:[^\/\\']|\\.)*\/)`;
const SED_LECTURE = new RegExp(String.raw`^sed -n '${ADRESSE}(?:,${ADRESSE})?p'(\s+[^\s-][^\s]*)*$`);

/** Une commande de terminal qui ne fait que lire ? Tout ce qui n'est pas reconnu est compté comme autre chose. */
export function lectureSeule(commande) {
  const sansRedirectionsSures = String(commande).replace(/2>\s*\/dev\/null|2>&1/g, ' ');
  if (/[<>]/.test(sansRedirectionsSures) || /\$\(|`/.test(sansRedirectionsSures)) return false;
  return sansRedirectionsSures
    .split(/&&|\|\||[;|\n]/)
    .map((m) => m.trim().replace(/^(do|then)\s+/, ''))
    .filter(Boolean)
    .every((m) => LECTURE.test(m) || SED_LECTURE.test(m));
}

/** Ce qu'une session a fait en premier, d'après son enregistrement : jusqu'à la commande de reprise. */
export function debutDeSession(lignes) {
  const res = { messagesPersonne: [], reveil: false, clear: false, premiereCommande: null, quand: null, avant: [], autres: [], reprise: false };
  for (const x of lignes) {
    if (x.type === 'user') {
      const c = x.message?.content;
      const texte = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join(' ') : '';
      const resultatOutil = Array.isArray(c) && c.some((b) => b.type === 'tool_result');
      if (resultatOutil || x.isMeta) continue;
      if (x.origin?.kind === 'task-notification') {
        if (/passation est en attente/.test(texte)) res.reveil = true;
        continue;
      }
      if (/<command-name>\/clear<\/command-name>/.test(texte)) {
        res.clear = true;
        continue;
      }
      if (/^<(command-name|local-command)/.test(texte.trim())) continue;
      if (texte.trim()) res.messagesPersonne.push(texte.trim().slice(0, 120));
    } else if (x.type === 'assistant' && x.isSidechain !== true) {
      for (const b of x.message?.content || []) {
        if (b.type !== 'tool_use') continue;
        const commande = b.name === 'Bash' ? String(b.input?.command || '').trim() : `(outil ${b.name}${b.input?.file_path ? ' ' + b.input.file_path : ''})`;
        res.premiereCommande ??= commande;
        res.quand ??= x.timestamp || null;
        if (b.name === 'Bash' && /^appforge passation reprendre\b/.test(commande)) {
          res.reprise = true;
          return res;
        }
        res.avant.push(commande);
        const lecture = ['Read', 'Glob', 'Grep'].includes(b.name) || (b.name === 'Bash' && lectureSeule(commande));
        if (!lecture) res.autres.push(commande);
        if (res.avant.length >= 12) return res; // au-delà, ce n'est plus « en premier »
      }
    }
  }
  return res;
}

/** Analyse la trace. Renvoie la liste des passations avec leur verdict. Fonction pure (lecture des enregistrements à part). */
export function analyser(trace, lireEnregistrement) {
  const passations = [];
  const debuts = trace.filter((e) => e.evenement === 'debut_session');
  trace.forEach((e, i) => {
    if (e.evenement !== 'note') return;
    const suite = trace.slice(i + 1);
    const prochaineNote = suite.findIndex((x) => x.evenement === 'note');
    const fenetre = prochaineNote < 0 ? suite : suite.slice(0, prochaineNote);
    const reprise = fenetre.find((x) => x.evenement === 'reprise') || null;
    const finAncienne = e.session ? fenetre.find((x) => x.evenement === 'fin_session' && x.session === e.session) || null : null;
    const p = {
      numero: passations.length + 1,
      motif: e.motif,
      mode: e.mode,
      etape: e.etape,
      note: { quand: e.quand, session: e.session, jetons: e.jetons ?? null, fait: e.fait ?? null, prochaine: e.prochaine ?? null, question: e.question ?? null },
      finAncienne: finAncienne ? { quand: finAncienne.quand, raison: finAncienne.raison } : null,
      fermeeParLanceur: fenetre.some((x) => x.evenement === 'lanceur_ferme'),
      reveils: fenetre.filter((x) => x.evenement === 'reveil').length,
      reprise: reprise ? { quand: reprise.quand, session: reprise.session } : null,
      debut: null,
      problemes: [],
    };
    if (!reprise) p.problemes.push('la note n\'a pas été reprise');
    else {
      if (!reprise.session || reprise.session === e.session) p.problemes.push('la reprise s\'est faite dans la même session, pas dans une session neuve');
      if (e.session && !finAncienne) p.problemes.push('la fin de l\'ancienne session n\'est pas tracée');
      else if (finAncienne && Date.parse(e.quand) > Date.parse(finAncienne.quand)) p.problemes.push('la note a été écrite après la fin de l\'ancienne session');
      const debut = debuts.find((d) => d.session === reprise.session);
      const lignes = debut?.enregistrement ? lireEnregistrement(debut.enregistrement) : null;
      if (!lignes) p.problemes.push('l\'enregistrement de la session neuve est introuvable');
      else {
        p.debut = debutDeSession(lignes);
        if (!p.debut.reprise) p.problemes.push(`la session neuve n'a pas lancé « appforge passation reprendre » : sa première commande est ${p.debut.premiereCommande || 'absente'}`);
        if (p.debut.autres.length) p.problemes.push(`avant la reprise, la session neuve a fait autre chose que lire : ${p.debut.autres[0]}`);
        if (p.debut.messagesPersonne.length) p.problemes.push(`la personne a écrit avant la reprise : « ${p.debut.messagesPersonne[0]} »`);
        if (!p.debut.reveil) p.problemes.push('la session neuve n\'a pas été réveillée par le hook de démarrage');
      }
    }
    // Entre la réouverture par le lanceur et le démarrage de la session, il s'écoule une seconde environ.
    // Une longue attente veut dire que Claude Code attendait une réponse : sa question « dossier de confiance ».
    const ouverture = [...fenetre].reverse().find((x) => x.evenement === 'lanceur_ouvre' && (!reprise || Date.parse(x.quand) <= Date.parse(reprise.quand)));
    const debutNeuve = reprise ? debuts.find((d) => d.session === reprise.session) : null;
    p.attenteOuverture = ouverture && debutNeuve ? Math.round((Date.parse(debutNeuve.quand) - Date.parse(ouverture.quand)) / 1000) : null;
    p.geste = p.debut?.clear ? '/clear' : p.attenteOuverture != null && p.attenteOuverture > 20 ? `réponse à la question de confiance de Claude Code (attente de ${p.attenteOuverture} s à la réouverture)` : 'aucun';
    p.ok = p.problemes.length === 0;
    passations.push(p);
  });
  return passations;
}

const heure = (iso) => (iso ? new Date(iso).toLocaleTimeString('fr-FR') : '?');
const court = (id) => (id ? String(id).slice(0, 8) : '?');

export function compteRendu(passations) {
  const l = [];
  for (const p of passations) {
    l.push(`Passation ${p.numero} — ${p.motif}, étape « ${p.etape} » : ${p.ok ? 'PROUVÉE' : 'NON PROUVÉE'}`);
    l.push(`  Écrit avant : note de ${heure(p.note.quand)}, ${p.note.session ? `par la session ${court(p.note.session)}` : 'note écrite hors d\'une conversation (pilote automatique ou limite d\'usage)'}${p.note.jetons != null ? `, conversation de ${p.note.jetons} jetons` : ''}.`);
    if (p.note.fait) l.push(`    Vient d'être fait : ${p.note.fait}`);
    if (p.note.prochaine) l.push(`    Prochaine action : ${p.note.prochaine}.`);
    l.push(`    Question en attente : ${/[.?!…]\s*$/.test(p.note.question || '') ? p.note.question : `${p.note.question || 'aucune'}.`}`);
    if (p.note.session) l.push(`  Fin de l'ancienne session : ${p.finAncienne ? `${heure(p.finAncienne.quand)}${p.fermeeParLanceur ? ', fermée par le lanceur' : ''}` : 'non tracée'}.`);
    if (p.reprise) {
      l.push(`  Session neuve : ${court(p.reprise.session)}, réveillée ${p.reveils} fois.`);
      if (p.debut?.avant?.length) {
        l.push(`  Avant de reprendre, elle a vérifié les fichiers (${p.debut.avant.length} action(s), ${p.debut.autres.length ? 'PAS toutes en lecture seule' : 'toutes en lecture seule'}) :`);
        for (const c of p.debut.avant) l.push(`    - ${c.length > 110 ? c.slice(0, 110) + '…' : c}`);
        l.push(`  Puis elle a lancé : appforge passation reprendre (note reprise à ${heure(p.reprise.quand)}).`);
      } else l.push(`  Sa première commande : ${p.debut?.premiereCommande || '?'} (note reprise à ${heure(p.reprise.quand)}).`);
      l.push(`  Message de la personne avant la reprise : ${p.debut?.messagesPersonne?.length ? `« ${p.debut.messagesPersonne[0]} »` : 'aucun'}. Geste : ${p.geste}.`);
    }
    for (const pb of p.problemes) l.push(`  PROBLÈME : ${pb}.`);
    l.push('');
  }
  return l.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const dossier = args.find((a) => !a.startsWith('--'));
  const option = (nom, defaut) => {
    const i = args.indexOf(`--${nom}`);
    return i >= 0 ? Number(args[i + 1]) : defaut;
  };
  // Un dossier de projet, ou directement un fichier de trace gardé à part.
  const f = dossier && (existsSync(dossier) && statSync(dossier).isFile() ? dossier : join(dossier, 'projet', 'journal', 'passations.jsonl'));
  if (!f || !existsSync(f)) {
    console.error('Usage : node tests/reel/preuve.mjs <dossier du projet> [--etape 1] [--construction 1] [--sans-geste]\nAucune trace de passation trouvée.');
    process.exit(1);
  }
  const ici = (chemin) => String(chemin).replace(/^~(?=\/)/, homedir()); // une trace gardée peut écrire « ~ » pour le dossier personnel
  const passations = analyser(lireJsonl(f), (chemin) => (existsSync(ici(chemin)) ? lireJsonl(ici(chemin)) : null));
  console.log(compteRendu(passations));
  const ok = passations.filter((p) => p.ok);
  const nEtape = ok.filter((p) => p.motif !== 'construction').length;
  const nConstruction = ok.filter((p) => p.motif === 'construction').length;
  const sansGeste = ok.filter((p) => p.geste === 'aucun').length;
  console.log(`Bilan : ${passations.length} passation(s), ${ok.length} prouvée(s) — ${nEtape} à un changement d'étape, ${nConstruction} en pleine construction ; ${sansGeste} sans aucun geste.`);
  const manque = [];
  if (passations.some((p) => !p.ok)) manque.push('au moins une passation n\'est pas prouvée');
  if (nEtape < option('etape', 1)) manque.push(`moins de ${option('etape', 1)} passation(s) à un changement d'étape`);
  if (nConstruction < option('construction', 1)) manque.push(`moins de ${option('construction', 1)} passation(s) en pleine construction`);
  if (args.includes('--sans-geste') && sansGeste < ok.length) manque.push('une passation a demandé un geste');
  if (manque.length) {
    console.error('Preuve incomplète : ' + manque.join(' ; ') + '.');
    process.exit(1);
  }
  console.log('Preuve complète.');
}
