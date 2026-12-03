// Design tokens : lecture de tokens.css, génération de tokens.json, contrôles de cohérence.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

/** Lit les déclarations « --nom: valeur; » de tokens.css. Renvoie une Map nom → valeur (première définition). */
export function lireTokensCss(css) {
  const sansCommentaires = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const tokens = new Map();
  for (const m of sansCommentaires.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    if (!tokens.has(m[1])) tokens.set(m[1], m[2].trim());
  }
  return tokens;
}

/** { "couleur": { "fond": "#fff" }, "espace": { "1": "4px" } } : la famille est le premier mot du nom. */
export function versJson(tokens) {
  const res = {};
  for (const [nom, valeur] of tokens) {
    const [famille, ...reste] = nom.slice(2).split('-');
    (res[famille] ||= {})[reste.join('-') || 'defaut'] = valeur;
  }
  return res;
}

/** Module TypeScript pour les applications sans CSS (Expo) : valeurs en px converties en nombres. */
export function versTs(json) {
  const convertir = (v) => (/^-?\d+(\.\d+)?px$/.test(v) ? Number(v.slice(0, -2)) : /^-?\d+(\.\d+)?rem$/.test(v) ? Number(v.slice(0, -3)) * 16 : v);
  const objet = Object.fromEntries(Object.entries(json).map(([f, vals]) => [f, Object.fromEntries(Object.entries(vals).map(([k, v]) => [k.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()), convertir(v)]))]));
  return `// Généré par « appforge design tokens » depuis projet/maquette/tokens.css. Ne pas modifier à la main.\nexport const tokens = ${JSON.stringify(objet, null, 2)} as const;\n`;
}

const EXTENSIONS = new Set(['.css', '.scss', '.html', '.tsx', '.jsx', '.ts', '.js', '.mjs', '.vue', '.svelte']);
const DOSSIERS_IGNORES = new Set(['node_modules', '.next', '.expo', 'dist', 'build', 'out', '.git', 'tests', '__tests__', 'coverage', 'captures', 'public', 'assets']);
const FICHIERS_IGNORES = /^(tokens\.(css|json|ts)|cadre\.(css|js)|maquette-autonome\.html|.*\.config\.(js|ts|mjs|cjs)|.*\.(test|spec)\.[a-z]+|.*\.d\.ts)$/;

export function fichiersACOntroler(racine) {
  const res = [];
  const parcourir = (d) => {
    if (!existsSync(d)) return;
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      const s = statSync(p);
      if (s.isDirectory()) {
        if (!DOSSIERS_IGNORES.has(f)) parcourir(p);
      } else if (EXTENSIONS.has(extname(f)) && !FICHIERS_IGNORES.test(f)) res.push(p);
    }
  };
  for (const d of ['src', 'app', 'components', join('projet', 'maquette')]) parcourir(join(racine, d));
  return res;
}

const COULEURS_NOMMEES = 'white|black|red|blue|green|gray|grey|orange|yellow|purple|pink|brown|navy|teal|silver|gold|beige|maroon|olive|lime|cyan|magenta|violet|indigo';
const RE_HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g;
const RE_FONCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g;
const RE_NOMMEE = new RegExp(`\\b(?:color|background(?:-color|Color)?|border(?:-(?:top|right|bottom|left))?(?:-color|Color)?|fill|stroke|outline(?:-color|Color)?|tintColor|shadowColor)\\s*[:=]\\s*["'\`]?[^;,}\\n]*?\\b(${COULEURS_NOMMEES})\\b`, 'g');

/** Remplace les commentaires (HTML, CSS, JS en bloc) par des espaces, en gardant les retours à la ligne. */
export function sansCommentaires(texte) {
  return texte.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
}

/** Couleurs écrites en dur dans un texte. Une ligne contenant « couleur-ok » est acceptée telle quelle. */
export function couleursEnDur(texte) {
  const trouvees = [];
  const originales = texte.split('\n');
  sansCommentaires(texte).split('\n').forEach((ligne, i) => {
    if (originales[i].includes('couleur-ok')) return;
    // Un lien interne (href="#abc", data-aller) n'est pas une couleur.
    const nettoyee = ligne.replace(/(?:href|data-aller|xlink:href|id|for|aria-[a-z]+)\s*=\s*["'][^"']*["']/g, '').replace(/url\(\s*#[^)]*\)/g, '').replace(/&#x?[0-9a-fA-F]+;/g, '');
    for (const m of nettoyee.matchAll(RE_HEX)) trouvees.push({ ligne: i + 1, valeur: m[0] });
    for (const m of nettoyee.matchAll(RE_FONCTION)) trouvees.push({ ligne: i + 1, valeur: m[0] + '…)' });
    for (const m of nettoyee.matchAll(RE_NOMMEE)) trouvees.push({ ligne: i + 1, valeur: m[1] });
  });
  return trouvees;
}

/** Tokens utilisés (var(--x)) dans un texte, hors définitions locales (--x: …). */
export function tokensUtilises(texte) {
  const res = [];
  sansCommentaires(texte).split('\n').forEach((ligne, i) => {
    for (const m of ligne.matchAll(/var\(\s*(--[a-z0-9-]+)/gi)) res.push({ ligne: i + 1, nom: m[1] });
  });
  return res;
}

/**
 * Contrôle complet. Renvoie la liste des problèmes [{ type, fichier, ligne, message }].
 * Types : fichier_absent, json_desynchronise, token_inconnu, couleur_en_dur.
 */
export function verifierDesign(racine) {
  const pb = [];
  const dm = join(racine, 'projet', 'maquette');
  const fCss = join(dm, 'tokens.css');
  const fJson = join(dm, 'tokens.json');
  const fDesign = join(racine, 'projet', 'DESIGN.md');
  for (const [f, nom] of [[fCss, 'projet/maquette/tokens.css'], [fJson, 'projet/maquette/tokens.json'], [fDesign, 'projet/DESIGN.md']]) {
    if (!existsSync(f)) pb.push({ type: 'fichier_absent', fichier: nom, message: `${nom} est absent.` });
  }
  if (!existsSync(fCss)) return pb;
  const tokens = lireTokensCss(readFileSync(fCss, 'utf8'));
  if (tokens.size === 0) pb.push({ type: 'fichier_absent', fichier: 'projet/maquette/tokens.css', message: 'tokens.css ne définit aucun token.' });
  if (existsSync(fJson)) {
    let actuel = null;
    try {
      actuel = JSON.parse(readFileSync(fJson, 'utf8'));
    } catch {
      /* traité ci-dessous */
    }
    if (JSON.stringify(actuel) !== JSON.stringify(versJson(tokens))) pb.push({ type: 'json_desynchronise', fichier: 'projet/maquette/tokens.json', message: 'tokens.json ne correspond plus à tokens.css : relancer « appforge design tokens ».' });
  }
  // DESIGN.md ne doit citer que des tokens qui existent.
  if (existsSync(fDesign)) {
    readFileSync(fDesign, 'utf8').split('\n').forEach((ligne, i) => {
      for (const m of ligne.matchAll(/`(--[a-z0-9-]+)`/gi)) {
        if (m[1].endsWith('-')) continue; // « --espace-* » écrit comme famille
        if (!tokens.has(m[1])) pb.push({ type: 'token_inconnu', fichier: 'projet/DESIGN.md', ligne: i + 1, message: `DESIGN.md cite le token ${m[1]}, absent de tokens.css.` });
      }
    });
  }
  for (const f of fichiersACOntroler(racine)) {
    const rel = relative(racine, f);
    const texte = readFileSync(f, 'utf8');
    // Les variables définies dans le fichier lui-même (--x: …) sont des variables locales, pas des tokens.
    const locales = new Set([...texte.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]));
    for (const u of tokensUtilises(texte)) {
      if (!tokens.has(u.nom) && !locales.has(u.nom)) pb.push({ type: 'token_inconnu', fichier: rel, ligne: u.ligne, message: `${rel}:${u.ligne} utilise ${u.nom}, absent de tokens.css.` });
    }
    for (const c of couleursEnDur(texte)) pb.push({ type: 'couleur_en_dur', fichier: rel, ligne: c.ligne, message: `${rel}:${c.ligne} couleur écrite en dur (${c.valeur}) : utiliser un token de tokens.css.` });
  }
  return pb;
}
