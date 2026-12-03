// Lecture de projet/PRD.md : écrans et exigences numérotées.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const PRIORITES = ['indispensable', 'important', 'plus tard'];

const sansAccent = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Renvoie { ecrans: [{id, nom, role}], exigences: [{id, titre, priorite, ecrans, verifiable, abandonnee}], problemes: [] }. */
export function lirePrd(texte) {
  const lignes = texte.split('\n');
  const ecrans = [];
  const exigences = [];
  const problemes = [];
  let section = '';
  let courante = null;
  for (const brute of lignes) {
    const l = brute.trim();
    const h2 = /^##\s+(.*)$/.exec(l);
    if (h2) {
      section = sansAccent(h2[1]).toLowerCase();
      courante = null;
      continue;
    }
    const h3 = /^###\s+(E-\d+)\s*[—–-]\s*(.+)$/.exec(l);
    if (h3) {
      courante = { id: h3[1], titre: h3[2].trim(), priorite: null, ecrans: [], verifiable: '', abandonnee: /abandonn/i.test(h3[2]) };
      exigences.push(courante);
      continue;
    }
    if (/^###\s/.test(l)) {
      courante = null;
      continue;
    }
    if (section.startsWith('ecrans') && l.startsWith('|')) {
      const c = l.split('|').slice(1, -1).map((x) => x.trim());
      if (c.length >= 2 && !/^:?-+:?$/.test(c[0]) && !/^identifiant$/i.test(c[1]) && !c[1].includes('{{')) {
        const id = c[1].replace(/`/g, '');
        if (id) ecrans.push({ id, nom: c[0], role: c[2] || '' });
      }
      continue;
    }
    if (courante) {
      let m;
      if ((m = /^-\s*Priorit[ée]\s*:\s*(.+)$/i.exec(l))) courante.priorite = m[1].trim().toLowerCase().replace(/[.*_]/g, '');
      else if ((m = /^-\s*[ÉE]crans?\s*:\s*(.+)$/i.exec(l))) courante.ecrans = m[1].split(',').map((x) => x.trim().replace(/[`.]/g, '')).filter((x) => x && !/^aucun$/i.test(x));
      else if ((m = /^-\s*V[ée]rifiable quand\s*:\s*(.+)$/i.exec(l))) courante.verifiable = m[1].trim();
      else if (/abandonn[ée]e/i.test(l) && /^-\s*Statut/i.test(l)) courante.abandonnee = true;
    }
  }
  const ids = new Set();
  const idsEcrans = new Set(ecrans.map((e) => e.id));
  if (ecrans.length === 0) problemes.push('Aucun écran dans le tableau « Écrans ».');
  for (const e of ecrans) if (!/^[a-z0-9-]+$/.test(e.id)) problemes.push(`Écran « ${e.nom} » : identifiant « ${e.id} » invalide (minuscules, chiffres et tirets seulement).`);
  if (exigences.length === 0) problemes.push('Aucune exigence (titres attendus : « ### E-01 — Titre »).');
  for (const x of exigences) {
    if (ids.has(x.id)) problemes.push(`${x.id} est utilisé deux fois.`);
    ids.add(x.id);
    if (x.abandonnee) continue;
    if (!PRIORITES.includes(x.priorite)) problemes.push(`${x.id} : priorité « ${x.priorite ?? 'absente'} » (attendu : ${PRIORITES.join(', ')}).`);
    if (x.priorite !== 'plus tard' && (!x.verifiable || x.verifiable.includes('{{'))) problemes.push(`${x.id} : ligne « Vérifiable quand : » manquante.`);
    for (const e of x.ecrans) if (!idsEcrans.has(e)) problemes.push(`${x.id} : écran « ${e} » absent du tableau des écrans.`);
  }
  return { ecrans, exigences, problemes };
}

export function lirePrdDuProjet(racine) {
  const f = join(racine, 'projet', 'PRD.md');
  if (!existsSync(f)) return { ecrans: [], exigences: [], problemes: ['projet/PRD.md est absent.'] };
  return lirePrd(readFileSync(f, 'utf8'));
}
