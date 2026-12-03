#!/usr/bin/env node
// Documents générés : index des décisions, index et graphe du plan. Voir « appforge plan aide ».
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { echouer, lireTaches, racineOuErreur } from './lib/projet.mjs';
import { lirePrdDuProjet } from './lib/prd.mjs';

const AIDE = `Usage : appforge plan <commande>
  decisions     régénère projet/DECISIONS.md depuis les fiches de projet/decisions/
  index         régénère l'index et le graphe de dépendances dans projet/PLAN.md, et l'index des décisions
  exigences     vérifie la forme de projet/PRD.md et liste écrans et exigences (JSON)`;

const [commande] = process.argv.slice(2);

/** Lit une fiche de décision : titre et champs « - Clé : valeur » de l'en-tête. */
export function lireFiche(texte, fichier) {
  const titre = /^#\s+(.+)$/m.exec(texte)?.[1].trim() || fichier;
  const champ = (nom) => new RegExp(`^-\\s*${nom}\\s*:\\s*(.+)$`, 'im').exec(texte)?.[1].trim() || '';
  const numero = /^(\d+)/.exec(fichier)?.[1] || '';
  return { numero, titre: titre.replace(/^\d+\s*[—–-]\s*/, ''), date: champ('Date'), statut: champ('Statut'), par: champ('Décidée par'), fonctionnalites: champ('Fonctionnalités concernées'), fichier };
}

function indexDecisions(racine) {
  const dossier = join(racine, 'projet', 'decisions');
  const fiches = existsSync(dossier)
    ? readdirSync(dossier).filter((f) => /^\d+.*\.md$/.test(f) && !f.startsWith('000-')).sort().map((f) => lireFiche(readFileSync(join(dossier, f), 'utf8'), f))
    : [];
  const l = ['# Décisions', '', '> Index généré par `appforge plan decisions`. Ne pas modifier à la main : les fiches sont dans `projet/decisions/`.', ''];
  if (fiches.length === 0) l.push('*(aucune décision pour l\'instant)*');
  else {
    l.push('| N° | Décision | Statut | Décidée par | Concerne | Date |', '|---|---|---|---|---|---|');
    for (const f of fiches) l.push(`| ${f.numero} | [${f.titre}](decisions/${f.fichier}) | ${f.statut || '—'} | ${f.par || '—'} | ${f.fonctionnalites || '—'} | ${f.date || '—'} |`);
  }
  writeFileSync(join(racine, 'projet', 'DECISIONS.md'), l.join('\n') + '\n');
  return fiches;
}

const SYMBOLE = { a_faire: '⬜', en_cours: '🔧', validee: '✅', bloquee: '⛔' };
const NOM_STATUT = { a_faire: 'à faire', en_cours: 'en cours', validee: 'validée', bloquee: 'bloquée', atteint: 'à essayer', valide: 'validé' };

/** Texte généré pour PLAN.md : tableau par jalon + graphe Mermaid des dépendances. */
export function texteIndex(taches) {
  const l = [];
  const jalons = [...(taches.jalons || [])].sort((a, b) => a.n - b.n);
  for (const j of jalons) {
    l.push(`### Jalon ${j.n} — ${j.nom} (${NOM_STATUT[j.statut] || 'à faire'})`, '', '| Tranche | Titre | Type | Exigences | Dépend de | Statut |', '|---|---|---|---|---|---|');
    for (const t of taches.tranches.filter((x) => x.jalon === j.n)) {
      l.push(`| ${t.id} | ${t.titre} | ${t.type} | ${(t.exigences || []).join(', ') || '—'} | ${(t.dependances || []).join(', ') || '—'} | ${SYMBOLE[t.statut] || '⬜'} ${NOM_STATUT[t.statut] || 'à faire'} |`);
    }
    l.push('');
  }
  if (taches.tranches.length) {
    l.push('### Ordre et dépendances', '', '```mermaid', 'flowchart LR');
    for (const j of jalons) {
      l.push(`  subgraph J${j.n}["Jalon ${j.n} — ${String(j.nom).replace(/"/g, "'")}"]`);
      for (const t of taches.tranches.filter((x) => x.jalon === j.n)) l.push(`    ${t.id.replace('-', '')}["${t.id} ${String(t.titre).replace(/"/g, "'")}"]`);
      l.push('  end');
    }
    for (const t of taches.tranches) for (const d of t.dependances || []) l.push(`  ${d.replace('-', '')} --> ${t.id.replace('-', '')}`);
    l.push('```', '');
  }
  return l.join('\n');
}

const DEBUT = '<!-- appforge:index:debut -->';
const FIN = '<!-- appforge:index:fin -->';

function indexPlan(racine) {
  const f = join(racine, 'projet', 'PLAN.md');
  const taches = lireTaches(racine);
  let texte = existsSync(f) ? readFileSync(f, 'utf8') : '# Plan\n\n' + DEBUT + '\n' + FIN + '\n';
  const bloc = `${DEBUT}\n<!-- Généré par « appforge plan index » depuis projet/taches.json. Ne pas modifier à la main. -->\n\n${texteIndex(taches)}${FIN}`;
  if (texte.includes(DEBUT) && texte.includes(FIN)) texte = texte.slice(0, texte.indexOf(DEBUT)) + bloc + texte.slice(texte.indexOf(FIN) + FIN.length);
  else texte = texte.trimEnd() + '\n\n' + bloc + '\n';
  writeFileSync(f, texte);
  return taches;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  switch (commande) {
    case undefined:
    case 'aide':
      console.log(AIDE);
      break;
    case 'decisions': {
      const fiches = indexDecisions(racineOuErreur());
      console.log(`projet/DECISIONS.md régénéré : ${fiches.length} décision(s).`);
      break;
    }
    case 'index': {
      const racine = racineOuErreur();
      const taches = indexPlan(racine);
      const fiches = indexDecisions(racine);
      console.log(`projet/PLAN.md régénéré (${taches.tranches.length} tranche(s)) ; projet/DECISIONS.md régénéré (${fiches.length} décision(s)).`);
      break;
    }
    case 'exigences': {
      const prd = lirePrdDuProjet(racineOuErreur());
      console.log(JSON.stringify(prd, null, 2));
      if (prd.problemes.length) process.exit(1);
      break;
    }
    default:
      echouer(`Commande inconnue : ${commande}\n${AIDE}`, 2);
  }
}
