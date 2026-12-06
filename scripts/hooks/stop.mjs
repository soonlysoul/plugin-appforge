#!/usr/bin/env node
// Stop : (1) passation — pose la marque de relance pour le lanceur quand une note attend et que la session
// est au repos ; (2) tant qu'une boucle de construction est active pour CETTE session et qu'il reste une tranche
// faisable, relance Claude au lieu de le laisser s'arrêter. Dans tous les autres cas, laisse s'arrêter.
// Protections : boucle liée à la session, nombre maximum de relances, arrêt si rien ne progresse,
// et à la moindre anomalie on laisse s'arrêter (jamais de boucle infinie).
import { executer } from './commun.mjs';
import { ecrireEtat, ecrireJson, journal, lireEtat, lireTaches, maintenant } from '../lib/projet.mjs';
import { cheminRelance, doitRelancer, tracer } from '../lib/passation.mjs';
import { integre, signatureAvancement, suivante, MAX_ESSAIS } from '../lib/taches.mjs';

/** Décision pure, pour les tests. Renvoie { relancer, raison, boucle } (boucle = nouvel état à enregistrer). */
export function decider(boucle, taches, sessionId) {
  if (!boucle?.active) return { relancer: false, raison: null, boucle };
  if (boucle.session_id && sessionId && boucle.session_id !== sessionId) return { relancer: false, raison: null, boucle };
  const b = { ...boucle, session_id: boucle.session_id || sessionId || null };
  const fin = (raison) => ({ relancer: false, raison, boucle: { ...b, active: false, arret: raison } });
  if (!integre(taches)) return fin('le plan verrouillé a été modifié à la main');
  const s = suivante(taches);
  if (s.action !== 'tranche') return fin({ jalon: 'étape à essayer atteinte', humain: "une tranche attend l'utilisateur", bloque: 'plus aucune tranche faisable', termine: 'tout est construit', plan: 'plan non verrouillé' }[s.action] || s.action);
  const signature = signatureAvancement(taches);
  b.sans_progres = signature === b.signature ? (b.sans_progres || 0) + 1 : 0;
  b.signature = signature;
  b.iterations = (b.iterations || 0) + 1;
  if (b.iterations > (b.max_iterations || 10)) return fin(`maximum de ${b.max_iterations || 10} relances atteint`);
  if (b.sans_progres >= 2) return fin('aucune tranche n\'a avancé depuis 2 relances');
  const t = s.tranche;
  const message = [
    `La construction n'est pas terminée (relance ${b.iterations}/${b.max_iterations || 10}).`,
    `Prochaine tranche : ${t.id} « ${t.titre} », essai ${s.palier.essai}/${MAX_ESSAIS}. ${s.palier.consigne}`,
    'Reprendre la boucle de /plugin-appforge:construire à l\'étape « Pour chaque tranche » : appforge taches suivante, puis développeur, évaluateur, appforge taches valider.',
    'Si la boucle doit vraiment s\'arrêter (raison de la liste fermée), lancer « appforge etat boucle arreter --raison "…" » puis expliquer pourquoi à l\'utilisateur.',
  ].join('\n');
  return { relancer: true, raison: message, boucle: b };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  executer((entree, racine) => {
    const etat = lireEtat(racine);
    // Passation d'abord : si cette session a écrit une note de passation, elle doit s'arrêter pour
    // laisser la place à une session neuve. On ne relance donc pas la boucle. Et si Claude a été
    // ouvert par le lanceur, on lui dit que la session est au repos : il la fermera et en ouvrira une.
    const note = etat.passation?.note;
    if (note?.statut === 'en_attente') {
      if (doitRelancer({ etat, taches: lireTaches(racine), entree })) {
        ecrireJson(cheminRelance(racine), { session_id: entree.session_id || null, quand: maintenant() });
        tracer(racine, 'relance', { session: entree.session_id || null });
        return;
      }
      if (!note.session_avant || !entree.session_id || note.session_avant === entree.session_id) return;
    }
    if (!etat.boucle?.active) return;
    // Un agent (développeur, évaluateur) travaille encore en arrière-plan : ce n'est pas un arrêt,
    // seulement une pause. Claude sera rappelé quand l'agent aura fini ; ne rien compter, ne rien relancer.
    if ((entree.background_tasks || []).some((t) => !t.status || t.status === 'running')) return;
    const d = decider(etat.boucle, lireTaches(racine), entree.session_id);
    if (d.boucle === etat.boucle) return; // autre session : on ne touche à rien
    etat.boucle = d.boucle;
    ecrireEtat(racine, etat);
    if (!d.relancer) {
      journal(racine, `Boucle de construction arrêtée : ${d.raison}.`);
      return;
    }
    process.stdout.write(JSON.stringify({ decision: 'block', reason: d.raison }));
  });
}
