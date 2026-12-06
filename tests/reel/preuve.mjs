#!/usr/bin/env node
// Preuve d'un essai réel de passation. Lit, dans un projet appforge, la trace des passations
// (projet/journal/passations.jsonl) et l'enregistrement de chaque session neuve, et vérifie pour
// chaque passation :
//   1. la note a été écrite AVANT la fin de l'ancienne session ;
//   2. la session qui reprend est une AUTRE session ;
//   3. la première commande de la session neuve est « appforge passation reprendre » ;
//   4. aucun message de la personne entre le démarrage de la session neuve et cette commande.
// Usage : node tests/reel/preuve.mjs <dossier du projet> [--etape 1] [--construction 1] [--sans-geste]
//   --etape N / --construction N : nombre minimum de passations réussies de chaque sorte
//   --sans-geste : échoue aussi si une passation a demandé /clear
// Sortie : un compte rendu lisible ; code 0 si tout est prouvé, 1 sinon.
import { existsSync, readFileSync } from 'node:fs';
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

/** Ce qu'une session a fait en premier, d'après son enregistrement. */
export function debutDeSession(lignes) {
  const res = { messagesPersonne: [], reveil: false, clear: false, premiereCommande: null, quand: null };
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
        if (b.type === 'tool_use') {
          res.premiereCommande = b.name === 'Bash' ? String(b.input?.command || '').trim() : `(outil ${b.name})`;
          res.quand = x.timestamp || null;
          return res;
        }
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
        if (!/^appforge passation reprendre\b/.test(p.debut.premiereCommande || '')) p.problemes.push(`la première commande de la session neuve n'est pas « appforge passation reprendre » mais : ${p.debut.premiereCommande || 'aucune'}`);
        if (p.debut.messagesPersonne.length) p.problemes.push(`la personne a écrit avant la reprise : « ${p.debut.messagesPersonne[0]} »`);
        if (!p.debut.reveil) p.problemes.push('la session neuve n\'a pas été réveillée par le hook de démarrage');
      }
    }
    p.geste = p.debut?.clear ? '/clear' : 'aucun';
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
    l.push(`  Écrit avant : note de ${heure(p.note.quand)}, par la session ${court(p.note.session)}${p.note.jetons != null ? `, conversation de ${p.note.jetons} jetons` : ''}.`);
    if (p.note.fait) l.push(`    Vient d'être fait : ${p.note.fait}`);
    if (p.note.prochaine) l.push(`    Prochaine action : ${p.note.prochaine}.`);
    l.push(`    Question en attente : ${p.note.question || 'aucune'}.`);
    l.push(`  Fin de l'ancienne session : ${p.finAncienne ? `${heure(p.finAncienne.quand)}${p.fermeeParLanceur ? ', fermée par le lanceur' : ''}` : 'non tracée'}.`);
    if (p.reprise) {
      l.push(`  Session neuve : ${court(p.reprise.session)}, réveillée ${p.reveils} fois.`);
      l.push(`  Sa première commande : ${p.debut?.premiereCommande || '?'} (note reprise à ${heure(p.reprise.quand)}).`);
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
  const f = dossier && join(dossier, 'projet', 'journal', 'passations.jsonl');
  if (!f || !existsSync(f)) {
    console.error('Usage : node tests/reel/preuve.mjs <dossier du projet> [--etape 1] [--construction 1] [--sans-geste]\nAucune trace de passation trouvée.');
    process.exit(1);
  }
  const passations = analyser(lireJsonl(f), (chemin) => (existsSync(chemin) ? lireJsonl(chemin) : null));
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
  if (args.includes('--sans-geste') && sansGeste < ok.length) manque.push('une passation a demandé /clear');
  if (manque.length) {
    console.error('Preuve incomplète : ' + manque.join(' ; ') + '.');
    process.exit(1);
  }
  console.log('Preuve complète.');
}
