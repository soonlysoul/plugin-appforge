#!/usr/bin/env node
// SessionEnd : trace la fin de la session (fermeture, /clear, arrêt par le lanceur). Ne décide rien.
// Avec la trace du démarrage, cela permet de prouver l'ordre des faits autour d'une passation.
import { executer } from './commun.mjs';
import { tracer } from '../lib/passation.mjs';

executer((entree, racine) => {
  tracer(racine, 'fin_session', { session: entree.session_id || null, raison: entree.reason || null });
});
