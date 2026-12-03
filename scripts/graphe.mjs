#!/usr/bin/env node
// Carte de l'application pour quelqu'un qui ne lit pas le code.
//   appforge graphe                 analyse le code → docs/comprendre/graphe.json + graphe.html
//   appforge graphe a-relire        liste les fiches dont le code a changé depuis leur rédaction
//   appforge graphe empreintes      note que les fiches viennent d'être relues (après le rédacteur)
// Principe : la STRUCTURE (boîtes, flèches, fichiers) vient uniquement du code (dependency-cruiser,
// dossiers, routes). Les TEXTES viennent des fiches feature.json et de docs/comprendre/textes.json.
// Une flèche devinée (lien de navigation lu dans le texte du code) est marquée « déduit ».
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { analyserArgs, echouer, lireEtat, lireJson, maintenant, racineOuErreur, RACINE_PLUGIN } from './lib/projet.mjs';
import { lirePrdDuProjet } from './lib/prd.mjs';

const SERVICES = {
  stripe: 'Paiement (Stripe)', '@stripe/stripe-js': 'Paiement (Stripe)', '@supabase/supabase-js': 'Supabase', '@supabase/ssr': 'Supabase', resend: 'Envoi d\'e-mails (Resend)', nodemailer: 'Envoi d\'e-mails',
  openai: 'IA (OpenAI)', '@anthropic-ai/sdk': 'IA (Claude)', 'expo-notifications': 'Notifications', 'expo-location': 'Position GPS', 'expo-camera': 'Appareil photo', 'expo-image-picker': 'Photos',
  'expo-sqlite': 'Base de données de l\'appareil', firebase: 'Firebase', '@vercel/blob': 'Stockage de fichiers', '@vercel/kv': 'Stockage (Vercel)', twilio: 'SMS (Twilio)', 'web-push': 'Notifications web',
  'next-auth': 'Connexion des utilisateurs', '@clerk/nextjs': 'Connexion des utilisateurs (Clerk)',
};
const NOMS_TYPE = { ecran: 'Écran', fonctionnalite: 'Fonctionnalité', donnee: 'Données', service: 'Service extérieur', commun: 'Partie commune' };

function lister(dossier, filtre = () => true) {
  const res = [];
  const aller = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) {
        if (f !== 'node_modules' && !f.startsWith('.')) aller(p);
      } else if (filtre(p)) res.push(p);
    }
  };
  if (existsSync(dossier)) aller(dossier);
  return res.sort();
}
const unix = (p) => p.split(sep).join('/');

/** Empreinte du code d'une fonctionnalité (hors feature.json) : sert à savoir si la fiche est à relire. */
export function empreinteDossier(dossier) {
  const h = createHash('sha256');
  for (const f of lister(dossier, (p) => !p.endsWith('feature.json'))) h.update(unix(relative(dossier, f))).update(readFileSync(f));
  return h.digest('hex').slice(0, 12);
}

/** Adresse d'un écran à partir de son fichier, ou null. */
export function routeDe(fichier, stack) {
  const m = /^src\/app\/(.*)$/.exec(fichier);
  if (!m) return null;
  let reste = m[1];
  if (stack === 'expo') {
    if (!/\.(tsx|jsx)$/.test(reste) || /(^|\/)(_layout|\+[a-z-]+)\.(tsx|jsx)$/.test(reste)) return null;
    reste = reste.replace(/\.(tsx|jsx)$/, '').replace(/(^|\/)index$/, '');
  } else {
    if (!/(^|\/)page\.(tsx|jsx|ts|js)$/.test(reste)) return null;
    reste = reste.replace(/(^|\/)page\.(tsx|jsx|ts|js)$/, '');
  }
  const segments = reste.split('/').filter((s) => s && !/^\(.*\)$/.test(s));
  return '/' + segments.join('/');
}

/** À quelle boîte appartient un fichier ? */
export function boiteDe(fichier, stack) {
  let m;
  if ((m = /^src\/features\/([^/]+)\//.exec(fichier))) return { id: `fonctionnalite:${m[1]}`, type: 'fonctionnalite', cle: m[1] };
  const route = routeDe(fichier, stack);
  if (route !== null) return { id: `ecran:${route}`, type: 'ecran', cle: route };
  if ((m = /^src\/app\/api\/(.+?)\/route\.[a-z]+$/.exec(fichier))) return { id: 'commun:api', type: 'commun', cle: 'api' };
  if ((m = /^src\/data\/([^/]+?)\.[a-z]+$/.exec(fichier))) return { id: `donnee:${m[1]}`, type: 'donnee', cle: m[1] };
  if ((m = /^node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(fichier))) return SERVICES[m[1]] ? { id: `service:${SERVICES[m[1]]}`, type: 'service', cle: SERVICES[m[1]] } : null;
  if ((m = /^src\/app\//.exec(fichier))) return { id: 'commun:habillage', type: 'commun', cle: 'habillage' };
  if ((m = /^src\/([^/]+)\//.exec(fichier))) return { id: `commun:${m[1]}`, type: 'commun', cle: m[1] };
  return null;
}

const NOMS_COMMUN = { api: 'Portes d\'entrée du serveur', habillage: 'Habillage commun des écrans', components: 'Éléments d\'interface partagés', lib: 'Outils partagés', hooks: 'Outils partagés (écrans)', styles: 'Styles' };

/** Construit le graphe à partir de la sortie JSON de dependency-cruiser. Fonction pure (hors lecture des fiches). */
export function construire({ depcruise, racine, stack, prd, textes = {}, nomApp = '' }) {
  const analyses = depcruise?.summary?.totalCruised ?? 0;
  if (analyses === 0) throw new Error('Aucun fichier analysé (cause fréquente : TypeScript 7.0 → installer typescript@^6). Carte non générée plutôt que fausse.');
  const noeuds = new Map();
  const liens = new Map();
  const obtenir = (b, fichier) => {
    if (!noeuds.has(b.id)) noeuds.set(b.id, { id: b.id, type: b.type, cle: b.cle, nom: '', resume: '', explications: {}, ouModifier: [], fichiers: [], tests: [], exigences: [], route: b.type === 'ecran' ? b.cle : null, aRelire: false, provenance: 'code' });
    const n = noeuds.get(b.id);
    if (fichier && !fichier.startsWith('node_modules/') && !n.fichiers.includes(fichier)) n.fichiers.push(fichier);
    return n;
  };
  const lier = (de, vers, preuve, extra = {}) => {
    if (de === vers) return;
    const id = `${de}→${vers}→${extra.type || 'utilise'}`;
    if (!liens.has(id)) liens.set(id, { de, vers, type: 'utilise', provenance: 'code', valide: true, regles: [], preuves: [], ...extra });
    const l = liens.get(id);
    if (preuve && l.preuves.length < 5) l.preuves.push(preuve);
    return l;
  };
  for (const m of depcruise.modules || []) {
    const source = unix(m.source);
    const b = boiteDe(source, stack);
    if (!b) continue;
    obtenir(b, source);
    for (const d of m.dependencies || []) {
      const cible = unix(d.resolved || '');
      const bc = boiteDe(cible, stack);
      if (!bc) continue;
      obtenir(bc, cible);
      const l = lier(b.id, bc.id, { fichier: source, importe: d.module });
      if (l && d.valid === false) {
        l.valide = false;
        for (const r of d.rules || []) if (!l.regles.includes(r.name)) l.regles.push(r.name);
      }
    }
  }
  // Navigation entre écrans : invisible pour l'analyse des imports, lue dans le texte du code → « déduit ».
  const routes = [...noeuds.values()].filter((n) => n.type === 'ecran').map((n) => n.route);
  const versRoute = (cible) => {
    const propre = cible.split(/[?#]/)[0].replace(/\/$/, '') || '/';
    if (routes.includes(propre)) return propre;
    return routes.find((r) => r.includes('[') && new RegExp('^' + r.replace(/\[[^\]]+\]/g, '[^/]+') + '$').test(propre)) || null;
  };
  for (const n of [...noeuds.values()]) {
    if (n.type !== 'ecran' && n.type !== 'fonctionnalite') continue;
    for (const f of n.fichiers) {
      const chemin = join(racine, f);
      if (!existsSync(chemin)) continue;
      const code = readFileSync(chemin, 'utf8');
      for (const m of code.matchAll(/(?:href=\{?|router\.(?:push|replace)\(|redirect\(|navigate\()\s*["'`](\/[^"'`$]*)["'`]/g)) {
        const r = versRoute(m[1]);
        if (!r) continue;
        if (n.type === 'ecran') lier(n.id, `ecran:${r}`, { fichier: f, lien: m[1] }, { type: 'navigue', provenance: 'deduit' });
        else for (const e of [...liens.values()].filter((l) => l.vers === n.id && l.de.startsWith('ecran:'))) lier(e.de, `ecran:${r}`, { fichier: f, lien: m[1] }, { type: 'navigue', provenance: 'deduit' });
      }
    }
  }
  // Textes : fiches feature.json, écrans du PRD, textes.json du rédacteur.
  const ecransPrd = prd?.ecrans || [];
  for (const n of noeuds.values()) {
    n.fichiers.sort();
    if (n.type === 'fonctionnalite') {
      const d = join(racine, 'src', 'features', n.cle);
      const fiche = lireJson(join(d, 'feature.json'), null);
      if (fiche) {
        Object.assign(n, { nom: fiche.nom || '', resume: fiche.resume || '', explications: fiche.explications || {}, ouModifier: fiche.ouModifier || [], tests: fiche.tests || [], exigences: fiche.exigences || [], donnees: fiche.donnees || [] });
        n.aRelire = existsSync(d) && fiche.empreinte !== empreinteDossier(d);
      } else n.aRelire = true;
    } else if (n.type === 'ecran') {
      const dernier = n.route.split('/').filter(Boolean).pop();
      const e = ecransPrd.find((x) => x.id === dernier) || (n.route === '/' ? ecransPrd.find((x) => /accueil|entree|home|index/.test(x.id)) : null);
      if (e) Object.assign(n, { nom: e.nom, resume: e.role });
    } else if (n.type === 'service') n.nom = n.cle;
    else if (n.type === 'commun') n.nom = NOMS_COMMUN[n.cle] || `Dossier ${n.cle}`;
    else if (n.type === 'donnee') n.nom = n.cle === 'db' ? 'Connexion à la base de données' : `Données : ${n.cle}`;
    const t = textes[n.id];
    if (t) for (const c of ['nom', 'resume', 'explications', 'ouModifier']) if (t[c]) n[c] = t[c];
    if (!n.nom) n.nom = n.type === 'ecran' ? `Écran ${n.route}` : n.cle;
    for (const c of ['nom', 'resume']) if (String(n[c]).includes('{{')) n[c] = c === 'nom' ? n.cle : '';
    if (!n.resume && n.type !== 'commun') n.aRelire = true;
    delete n.cle;
  }
  const ordre = ['ecran', 'fonctionnalite', 'donnee', 'service', 'commun'];
  const listeNoeuds = [...noeuds.values()].sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type) || a.id.localeCompare(b.id));
  return {
    version: 1,
    genereLe: maintenant(),
    app: { nom: nomApp },
    types: NOMS_TYPE,
    analyses,
    noeuds: listeNoeuds,
    liens: [...liens.values()].filter((l) => noeuds.has(l.de) && noeuds.has(l.vers)),
    aRelire: listeNoeuds.filter((n) => n.aRelire).map((n) => n.id),
  };
}

/** Insère les données dans le gabarit de page. */
export function page(graphe) {
  const gabarit = readFileSync(join(RACINE_PLUGIN, 'templates', 'graphe', 'page.html'), 'utf8');
  const donnees = JSON.stringify(graphe).replace(/</g, '\\u003c');
  return gabarit.replace('/*__DONNEES__*/null', () => donnees).replaceAll('{{NOM}}', (graphe.app.nom || 'Mon application').replace(/[<>&]/g, ''));
}

function analyserProjet(racine, depuis) {
  if (depuis) return lireJson(depuis);
  const binaire = join(racine, 'node_modules', '.bin', process.platform === 'win32' ? 'depcruise.cmd' : 'depcruise');
  if (!existsSync(binaire)) echouer('dependency-cruiser n\'est pas installé dans le projet (npm install --save-dev dependency-cruiser).', 2);
  const r = spawnSync(binaire, ['src', '--output-type', 'json'], { cwd: racine, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, shell: process.platform === 'win32' });
  try {
    return JSON.parse(r.stdout);
  } catch {
    echouer('L\'analyse du code n\'a pas rendu de résultat lisible :\n' + (r.stderr || '').trim().split('\n').slice(-8).join('\n'), 2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2);
  const action = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'generer';
  const { options } = analyserArgs(action === argv[0] ? argv.slice(1) : argv);
  const racine = racineOuErreur();
  const features = join(racine, 'src', 'features');
  const dossiers = existsSync(features) ? readdirSync(features).filter((f) => statSync(join(features, f)).isDirectory()) : [];
  if (action === 'empreintes') {
    for (const nom of dossiers) {
      const f = join(features, nom, 'feature.json');
      if (!existsSync(f)) continue;
      const fiche = lireJson(f);
      fiche.empreinte = empreinteDossier(join(features, nom));
      writeFileSync(f, JSON.stringify(fiche, null, 2) + '\n');
    }
    console.log(`${dossiers.length} fiche(s) marquée(s) comme relue(s).`);
  } else if (action === 'a-relire') {
    const liste = dossiers.filter((nom) => lireJson(join(features, nom, 'feature.json'), {}).empreinte !== empreinteDossier(join(features, nom)));
    console.log(liste.length ? 'Fiches à relire (le code a changé depuis leur rédaction) :\n' + liste.map((n) => `  - src/features/${n}/feature.json`).join('\n') : 'Toutes les fiches sont à jour.');
  } else if (action === 'generer') {
    const etat = lireEtat(racine);
    const sortie = join(racine, 'docs', 'comprendre');
    mkdirSync(sortie, { recursive: true });
    let graphe;
    try {
      graphe = construire({ depcruise: analyserProjet(racine, typeof options.depuis === 'string' ? options.depuis : null), racine, stack: etat.stack, prd: lirePrdDuProjet(racine), textes: lireJson(join(sortie, 'textes.json'), {}), nomApp: etat.nom || '' });
    } catch (e) {
      echouer(e.message, 2);
    }
    writeFileSync(join(sortie, 'graphe.json'), JSON.stringify(graphe, null, 2) + '\n');
    writeFileSync(join(sortie, 'graphe.html'), page(graphe));
    const parType = (t) => graphe.noeuds.filter((n) => n.type === t).length;
    console.log(`Carte générée : ${parType('ecran')} écran(s), ${parType('fonctionnalite')} fonctionnalité(s), ${parType('donnee')} donnée(s), ${parType('service')} service(s), ${graphe.liens.length} lien(s) — ${graphe.analyses} fichier(s) analysé(s).`);
    console.log('Ouvrir : docs/comprendre/graphe.html (double-clic, fonctionne sans internet).');
    if (graphe.aRelire.length) console.log(`Textes à (ré)écrire pour ${graphe.aRelire.length} boîte(s) : ${graphe.aRelire.join(', ')}`);
    const invalides = graphe.liens.filter((l) => !l.valide);
    if (invalides.length) console.log(`Attention : ${invalides.length} lien(s) enfreignent les règles d'architecture (en rouge sur la carte).`);
  } else echouer('Usage : appforge graphe [--depuis analyse.json] | a-relire | empreintes', 2);
}
