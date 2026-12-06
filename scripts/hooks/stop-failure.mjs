#!/usr/bin/env node
// StopFailure : la session s'est arrêtée sur une erreur de l'outil (limite d'usage, panne, facturation).
// On le note pour que la reprise sache ce qui s'est passé. Aucune décision possible ici.
import { executer } from './commun.mjs';
import { ecrireEtat, journal, lireEtat, maintenant } from '../lib/projet.mjs';
import { heureDeReprise } from '../limite.mjs';
import { ecrireNote } from '../lib/passation.mjs';

const SENS = {
  rate_limit: "limite d'usage de l'abonnement atteinte",
  billing_error: 'problème de facturation du compte',
  authentication_failed: 'connexion au compte perdue',
  server_error: 'panne passagère du service',
  overloaded: 'service surchargé',
  max_output_tokens: 'réponse trop longue',
};

executer((entree, racine) => {
  const type = entree.error || 'unknown';
  const message = String(entree.last_assistant_message || entree.error_details || '').slice(0, 300);
  const reprise = type === 'rate_limit' ? heureDeReprise(message) : null;
  const etat = lireEtat(racine);
  etat.derniere_erreur = { type, sens: SENS[type] || 'erreur de l\'outil', message, quand: maintenant(), reprise_possible: reprise ? reprise.toISOString() : null };
  const construisait = etat.boucle?.active === true;
  if (etat.boucle?.active) etat.boucle = { ...etat.boucle, active: false, arret: SENS[type] || type };
  ecrireEtat(racine, etat);
  journal(racine, `Arrêt sur erreur : ${SENS[type] || type}${message ? ` (« ${message} »)` : ''}. Rien n'est perdu : /plugin-appforge:reprendre.`);
  // Passation : la limite d'usage a coupé une construction que la personne avait lancée. On laisse une note,
  // pour que la prochaine conversation reprenne la construction sans commande à taper. Une note déjà en
  // attente (écrite à un point sûr juste avant) est gardée telle quelle.
  if (type === 'rate_limit' && construisait && etat.passation?.accord === true && etat.passation.note?.statut !== 'en_attente' && process.env.APPFORGE_PILOTE !== '1') {
    ecrireNote(racine, { motif: 'construction', fait: `La construction a été coupée par la limite d'usage de l'abonnement${reprise ? ` (levée vers ${reprise.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })})` : ''}.`, mode: 'clear', session: entree.session_id || null });
  }
});
