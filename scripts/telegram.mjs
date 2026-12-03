#!/usr/bin/env node
// Envoie un message court sur Telegram, si l'utilisateur a configuré un bot. Sinon : ne fait rien, sans erreur.
//   appforge telegram "message"        envoie (silencieux si non configuré)
//   appforge telegram etat             dit si c'est configuré (sans montrer la clé)
//   appforge telegram tester           envoie un message d'essai et dit si ça a marché
// La clé est dans ~/.config/appforge/telegram.env (écrit par l'utilisateur lui-même) :
//   TELEGRAM_BOT_TOKEN=…
//   TELEGRAM_CHAT_ID=…
// Ce fichier n'est lu que par ce script ; Claude n'y a pas accès (réglages du projet).
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const FICHIER_CONFIG = process.env.APPFORGE_TELEGRAM_ENV || join(homedir(), '.config', 'appforge', 'telegram.env');

export function lireConfig(fichier = FICHIER_CONFIG) {
  if (!existsSync(fichier)) return null;
  const c = {};
  for (const l of readFileSync(fichier, 'utf8').split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Z_]+)\s*=\s*"?([^"\n]*?)"?\s*$/.exec(l);
    if (m) c[m[1]] = m[2];
  }
  return c.TELEGRAM_BOT_TOKEN && c.TELEGRAM_CHAT_ID ? { jeton: c.TELEGRAM_BOT_TOKEN, destinataire: c.TELEGRAM_CHAT_ID } : null;
}

/** Envoie un message. Renvoie { envoye, raison }. Ne lève jamais d'erreur. */
export async function envoyer(message, config = lireConfig()) {
  if (!config) return { envoye: false, raison: 'non configuré' };
  const base = process.env.APPFORGE_TELEGRAM_API || 'https://api.telegram.org';
  try {
    const r = await fetch(`${base}/bot${config.jeton}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: config.destinataire, text: String(message).slice(0, 1000), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15000),
    });
    return r.ok ? { envoye: true } : { envoye: false, raison: `refusé par Telegram (code ${r.status})` };
  } catch (e) {
    return { envoye: false, raison: 'Telegram injoignable (' + (e.name === 'TimeoutError' ? 'délai dépassé' : 'réseau') + ')' };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [commande, ...reste] = process.argv.slice(2);
  if (commande === 'etat') {
    console.log(lireConfig() ? 'Telegram est configuré.' : `Telegram n'est pas configuré (fichier attendu : ${FICHIER_CONFIG}).`);
  } else if (commande === 'tester') {
    const r = await envoyer('appforge : message d\'essai. Si tu lis ceci, les notifications fonctionnent.');
    console.log(r.envoye ? 'Message d\'essai envoyé.' : `Message non envoyé : ${r.raison}.`);
    process.exit(r.envoye ? 0 : 1);
  } else if (commande) {
    await envoyer([commande, ...reste].join(' '));
  } else {
    console.error('Usage : appforge telegram "message" | etat | tester');
    process.exit(2);
  }
}
