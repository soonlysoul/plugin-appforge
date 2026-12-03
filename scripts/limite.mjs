#!/usr/bin/env node
// Lit la sortie d'une session « claude -p --output-format stream-json » et dit si une limite d'usage
// a été atteinte, et jusqu'à quand attendre.
//   appforge limite fichier.jsonl      → JSON { limite, type, reprise, attente_s, source, credits, erreur, … }
// Trois signaux, du plus fiable au moins fiable (ne jamais reposer sur le seul texte, qui change souvent) :
//   1. événement rate_limit_event « rejected » avec resetsAt (secondes depuis 1970) ;
//   2. résultat en erreur avec api_error_status 429 ;
//   3. texte « You've hit your … limit · resets 3:45pm ».
import { readFileSync } from 'node:fs';

const JOURS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const ATTENTE_PRUDENTE_S = 30 * 60;
const MARGE_S = 120;

/** Heure murale actuelle dans un fuseau : { jour (0 = dimanche), minutes depuis minuit }. */
function heureMurale(date, fuseau) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return { jour: JOURS[p.weekday.toLowerCase().slice(0, 3)], minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/**
 * « resets 3:45pm », « resets Mon 12:00am », « resets 5am (Asia/Tokyo) » → date de la prochaine occurrence.
 * Renvoie null si le texte est illisible.
 */
export function heureDeReprise(texte, maintenant = new Date(), fuseauLocal) {
  const m = /resets?\s+(?:at\s+)?(?:(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?,?\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?(?:\s*\(([A-Za-z_]+\/[A-Za-z_+\-/]+|UTC)\))?/i.exec(texte || '');
  if (!m) return null;
  let h = Number(m[2]) % 12;
  if (m[4].toLowerCase() === 'p') h += 12;
  const cible = h * 60 + Number(m[3] || 0);
  let fuseau = m[5] || fuseauLocal;
  let ici;
  try {
    ici = heureMurale(maintenant, fuseau);
  } catch {
    fuseau = undefined;
    ici = heureMurale(maintenant, undefined);
  }
  let delta = cible - ici.minutes;
  if (m[1]) {
    const jours = (JOURS[m[1].toLowerCase().slice(0, 3)] - ici.jour + 7) % 7;
    delta += jours * 1440;
    if (delta <= 0) delta += 7 * 1440;
  } else if (delta <= 0) delta += 1440;
  const base = new Date(maintenant);
  base.setSeconds(0, 0);
  return new Date(base.getTime() + delta * 60000);
}

const TEXTE_LIMITE = /hit your [^\n]{0,40}limit|usage limit reached|\blimit reached\b|rate limit reached|out of (extra )?usage/i;
const TEXTE_CREDITS = /usage credits|monthly spend limit|out of extra usage|credits_required/i;

/** Analyse le contenu d'une sortie stream-json (ou json, ou texte). */
export function analyser(contenu, maintenant = new Date(), fuseauLocal) {
  let rejete = null;
  let resultat = null;
  let surCredits = false;
  let erreurAssistant = null;
  for (const ligne of String(contenu || '').split('\n')) {
    const l = ligne.trim();
    if (!l.startsWith('{')) continue;
    let e;
    try {
      e = JSON.parse(l);
    } catch {
      continue; // une ligne abîmée ne doit pas tout faire échouer
    }
    if (e.type === 'rate_limit_event' && e.rate_limit_info) {
      const i = e.rate_limit_info;
      if (i.isUsingOverage || i.overageInUse) surCredits = true;
      rejete = i.status === 'rejected' ? i : null; // seul le dernier état compte
    } else if (e.type === 'result') resultat = e;
    else if (e.type === 'assistant' && e.error) erreurAssistant = e.error;
  }
  const texte = resultat ? String(resultat.result ?? (resultat.errors || []).join(' ')) : resultat === null && !String(contenu).trim().startsWith('{') ? String(contenu || '').slice(-2000) : '';
  const enErreur = resultat ? resultat.is_error === true || (resultat.subtype && resultat.subtype !== 'success') : false;
  const base = {
    limite: false,
    type: null,
    reprise: null,
    attente_s: 0,
    source: null,
    credits: surCredits,
    erreur: enErreur ? texte.slice(0, 300) || resultat.subtype : null,
    session_id: resultat?.session_id ?? null,
    cout_usd: resultat?.total_cost_usd ?? null,
    tours: resultat?.num_turns ?? null,
    termine: Boolean(resultat),
  };
  const conclure = (source, type, quand) => {
    const reprise = quand && quand.getTime() > maintenant.getTime() - 60000 ? quand : null;
    const attente = reprise ? Math.max(60, Math.ceil((reprise.getTime() - maintenant.getTime()) / 1000) + MARGE_S) : ATTENTE_PRUDENTE_S;
    return { ...base, limite: true, type, source, reprise: reprise ? reprise.toISOString() : null, attente_s: attente, heure_illisible: !reprise, credits: surCredits || TEXTE_CREDITS.test(texte) };
  };
  const parTexte = heureDeReprise(texte, maintenant, fuseauLocal);
  if (rejete && (enErreur || !resultat)) return conclure('evenement', rejete.rateLimitType || null, rejete.resetsAt ? new Date(rejete.resetsAt * 1000) : parTexte);
  if (enErreur && (resultat.api_error_status === 429 || erreurAssistant === 'rate_limit')) return conclure('code 429', null, parTexte);
  if ((enErreur || !resultat) && TEXTE_LIMITE.test(texte)) return conclure('texte', null, parTexte);
  if (enErreur && TEXTE_CREDITS.test(texte)) return { ...base, credits: true };
  return base;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fichier = process.argv[2];
  if (!fichier) {
    console.error('Usage : appforge limite <sortie-de-session.jsonl>');
    process.exit(2);
  }
  console.log(JSON.stringify(analyser(readFileSync(fichier, 'utf8')), null, 2));
}
