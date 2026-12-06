#!/usr/bin/env node
// Passation : changer de session aux bons moments, sans rien perdre. Voir « appforge passation aide ».
import { analyserArgs, echouer, lireEtat, racineOuErreur } from './lib/projet.mjs';
import { annuler, contexte, enregistrerAccord, mesurer, mesurerDepart, MOTIFS, nombre, point, reprendre, seuilPour, verification } from './lib/passation.mjs';

const AIDE = `Usage : appforge passation <commande>
  point --motif <${MOTIFS.join('|')}> --fait "…" [--question "…"]
                      déclare un point sûr : décide s'il faut changer de session, écrit la note
                      de passation si oui, et dit quoi faire maintenant
  reprendre           reprend après une passation : affiche la procédure de l'étape qui suit
  lire                la dernière note de passation, en clair, et ce qui l'entoure (ne modifie rien)
  etat                tout l'état de la passation, en JSON
  mesure              taille de la conversation en cours, en jetons
  accord oui|non      enregistre l'accord de la personne (une fois par projet)
  annuler [--raison "…"]   abandonne la note en attente`;

const [commande, ...reste] = process.argv.slice(2);
const { options, libres } = analyserArgs(reste);
const texte = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

try {
  switch (commande) {
    case undefined:
    case 'aide':
      console.log(AIDE);
      break;
    case 'point': {
      const racine = racineOuErreur();
      const motif = texte(options.motif);
      const fait = texte(options.fait);
      if (!motif || !MOTIFS.includes(motif)) echouer(`Motif attendu : --motif ${MOTIFS.join(' | ')}.`, 2);
      if (!fait) echouer('Il faut dire ce qui vient d\'être fait : --fait "…" (une phrase).', 2);
      console.log(point(racine, { motif, fait, question: texte(options.question) }).texte);
      break;
    }
    case 'reprendre':
      console.log(reprendre(racineOuErreur()).texte);
      break;
    case 'lire':
      console.log(verification(racineOuErreur()));
      break;
    case 'etat': {
      const racine = racineOuErreur();
      const etat = lireEtat(racine);
      const p = etat.passation || {};
      const ctx = contexte(racine);
      console.log(
        JSON.stringify(
          {
            accord: p.accord ?? null,
            seuils: { etape: seuilPour(etat, 'etape', mesurerDepart(ctx.transcript)), construction: seuilPour(etat, 'construction', mesurerDepart(ctx.transcript)) },
            depart: mesurerDepart(ctx.transcript),
            note: p.note ?? null,
            point: p.point ?? null,
            total: p.total || 0,
            session: ctx.session,
            lanceur: ctx.atelier,
            pilote: ctx.pilote,
            jetons: mesurer(ctx.transcript),
          },
          null,
          2,
        ),
      );
      break;
    }
    case 'mesure': {
      const racine = racineOuErreur();
      const etat = lireEtat(racine);
      const enregistrement = contexte(racine).transcript;
      const n = mesurer(enregistrement);
      const depart = mesurerDepart(enregistrement);
      const seuils = `seuils : ${nombre(seuilPour(etat, 'etape', depart))} au changement d'étape, ${nombre(seuilPour(etat, 'construction', depart))} en construction`;
      console.log(n == null ? `Taille de la conversation indisponible (${seuils}).` : `Conversation : ${nombre(n)} jetons${depart != null ? `, dont ${nombre(depart)} dès le démarrage` : ''} (${seuils}).`);
      break;
    }
    case 'accord': {
      const racine = racineOuErreur();
      if (!['oui', 'non'].includes(libres[0])) echouer('Usage : appforge passation accord oui | non', 2);
      const oui = libres[0] === 'oui';
      enregistrerAccord(racine, oui);
      console.log(
        oui
          ? [
              'Accord enregistré : les étapes s\'enchaînent seules, et la session change d\'elle-même aux moments sûrs.',
              'Le lanceur est prêt : le fichier ./atelier a été créé dans le dossier du projet.',
              contexte(racine).atelier
                ? 'Claude est déjà ouvert par le lanceur : la fenêtre se fermera et se rouvrira d\'elle-même aux moments sûrs.'
                : 'Dis à la personne, en deux phrases simples : la prochaine fois, elle ouvre Claude depuis ce dossier avec la commande ./atelier, et tout se fera sans geste de sa part ; dans la conversation en cours, quand il faudra repartir d\'une mémoire neuve, tu lui afficheras une seule commande courte à taper, /clear.',
              'Préviens-la aussi, en une phrase : la première fois que Claude se rouvrira dans ce dossier, Claude Code lui demandera peut-être s\'il peut faire confiance au dossier ; elle choisit « Yes, I trust this folder » (flèche du bas, puis Entrée). C\'est une vérification de Claude Code, demandée une seule fois par dossier ; le plugin ne répond jamais à sa place.',
            ].join('\n')
          : 'Refus enregistré : rien ne change, chaque étape est proposée et c\'est la personne qui la lance.',
      );
      break;
    }
    case 'annuler': {
      const racine = racineOuErreur();
      console.log(annuler(racine, texte(options.raison) || 'annulée à la demande') ? 'Passation annulée.' : 'Aucune passation en attente.');
      break;
    }
    default:
      echouer(`Commande inconnue : ${commande}\n${AIDE}`, 2);
  }
} catch (e) {
  echouer(e.message);
}
