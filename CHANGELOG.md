# Journal des versions

## 0.2.0 — 2026-12-06 (non publiée)

La passation : le plugin change de session tout seul, aux bons moments.

- Les étapes s'enchaînent sans commande à taper. Après un « oui » à la validation de l'interview, de la maquette ou du plan, la suite démarre ; la question de validation le dit.
- Aux moments sûrs (fin d'étape, tranche validée, étape à essayer, verdict, modification acceptée), le plugin mesure la conversation. Si elle est lourde, il écrit l'état dans les fichiers du projet et repart d'une session neuve. Jamais au milieu d'une tranche, ni pendant une question.
- Nouveau lanceur `./atelier`, créé dans le projet après l'accord de la personne : il ouvre Claude, le ferme et le rouvre aux passations. Sans lui, le plugin affiche une seule commande courte, `/clear`. Jamais de clé payante.
- La session neuve se réveille seule et reprend la bonne étape (`appforge passation reprendre`). La règle qui l'y autorise est écrite dans `AGENTS.md` du projet, rubrique « Passation ».
- L'accord est demandé une fois par projet. Un refus garde le fonctionnement d'avant.
- Avec le reste : pilote automatique, limite d'usage, compteurs de la boucle, plan verrouillé, retour en arrière.
- Garde-fous : six passations par heure au plus, aucune sans progrès, trois réveils par note, arrêt du lanceur si la session neuve plante.
- Nouvelles commandes d'outil : `appforge passation point | reprendre | lire | mesure | etat | accord | annuler`, `appforge atelier installer`, `appforge doc passation`.
- Essai réel du 6 décembre 2026 : quatre passations prouvées par le lanceur, dont une en pleine construction ; le cas sans lanceur (`/clear`) vu aussi (`docs/essais/passation-2026-12-06.md`).
- Essais du 7 décembre 2026 : étape prête à essayer avec une question en attente, et pilote suivi d'une reprise, vus en vrai sur des projets d'exemple (`docs/essais/passation-2026-12-07.md`). Le réveil donne plus de faits (suite notée, question en attente, qui a ouvert la session, date de l'accord) ; à une étape à essayer, la session neuve présente l'étape avant de demander le verdict.
- Contrôle de validation : `npm run valider` (la validation stricte ne signale rien d'autre que l'avertissement connu sur `bin/`).

## 0.1.0 — 2026-12-03

Première version.

- Parcours complet : `creer` (interview), `maquette`, `planifier`, `construire`, essai par étapes.
- Construction vérifiée : une tranche à la fois, développeur puis évaluateur indépendant, validation prouvée (commande de preuve, rapport, mutants).
- Pilote automatique en arrière-plan, avec attente et reprise après une limite d'usage, et notifications Telegram en option.
- Consommation maîtrisée : un routeur choisit le modèle et l'effort de chaque session (profils économe, équilibré, qualité maximale).
- Comprendre son application : carte produite à partir du code, six documents en langage simple, `expliquer`.
- Changer d'avis : `modifier` (retouche ou évolution), `annuler` (retour à la dernière étape validée).
- `publier` (guidé, sans création de compte ni dépense à la place de la personne) et `importer` (projet existant).
- Deux familles d'applications : web (Next.js + SQLite) et mobile (Expo).
