# Procédure d'une tranche

Une tranche se construit toujours de la même façon. Le statut d'une tranche ne change que par `appforge taches …` ; `projet/taches.json` ne s'édite jamais à la main (un garde-fou le refuse).

## 1. Savoir quoi faire

`appforge taches suivante` répond en JSON :

| `action` | Sens | Quoi faire |
|---|---|---|
| `tranche` | une tranche est faisable | la construire (suite de cette fiche) ; `palier` dit avec quels moyens |
| `humain` | une tranche attend la personne (action à faire, dépense à accepter) | s'arrêter et le lui demander |
| `jalon` | toutes les tranches du jalon sont validées | s'arrêter : la personne essaie l'application |
| `bloque` | plus rien de faisable dans le jalon | s'arrêter et expliquer les blocages |
| `termine` | tout est construit | s'arrêter |

## 2. Construire (agent développeur)

1. `appforge taches demarrer T-NN`.
2. Lire : la tranche (`appforge taches montrer T-NN`), les exigences citées dans `projet/PRD.md`, les écrans cités dans `projet/maquette/`, `projet/CONVENTIONS.md`, la fiche de stack. Au deuxième essai : le dernier rapport `projet/evaluations/T-NN.md` d'abord.
3. Écrire **les tests d'abord** : un test par critère d'acceptation. Les lancer : ils doivent échouer (sinon ils ne vérifient rien).
4. Écrire le code le plus simple qui les fait passer, dans `src/features/<nom>/`, avec les tokens du design. Rien hors du périmètre de la tranche.
5. Mettre à jour `feature.json` (résumé, où modifier, tests).
6. Lancer la preuve de la tranche (en général `npm run verifier`) jusqu'à ce qu'elle passe en entier.
7. Regarder l'écran pour de vrai : `appforge capture page --avec-serveur "…" --chemin /… --sortie projet/evaluations/captures/T-NN-dev.png --mobile`, puis lire l'image et la comparer à la maquette.
8. `git add -A` puis `git commit -m "T-NN : <titre>"` (pas de push).

Le développeur ne valide pas sa tranche et n'écrit pas dans `projet/evaluations/` (sauf le dossier `captures/`).

## 3. Évaluer (agent évaluateur, contexte séparé)

L'évaluateur ne lit pas le récit du développeur : il juge l'application.

1. Relancer la preuve.
2. Jouer chaque critère d'acceptation **dans l'application qui tourne** (captures, ou petit script Playwright lancé avec `appforge avec-serveur`).
3. Comparer à la maquette, appliquer la grille de revue de `projet/CONVENTIONS.md`.
4. Écrire 2 à 4 mutants dans `projet/evaluations/T-NN.mutants.json` puis `appforge mutants T-NN` (sauf tranche purement visuelle ou socle).
5. Écrire `projet/evaluations/T-NN.md` avec une ligne `- Verdict : accepté` ou `- Verdict : refusé`.

## 4. Conclure

`valider` et `echec` enregistrent eux-mêmes dans git le rapport et l'état (dossier `projet/`).

- Verdict accepté → `appforge taches valider T-NN`. La commande relance la preuve, exige le rapport accepté (plus récent que le démarrage) et des mutants tous détectés. Si elle refuse, c'est un échec comme un autre.
- Verdict refusé, preuve en échec ou validation refusée → `appforge taches echec T-NN --type code --raison "…"`. La réponse dit la suite :
  - `reessayer` : nouvel essai avec le palier indiqué.
  - `bloquee` : `appforge taches annuler-travail T-NN` (met le code inachevé de côté), une entrée dans `projet/BLOCAGES.md`, puis `appforge taches suivante` — une tranche indépendante peut continuer.
- Échec qui ne vient pas du code → tout de suite `--type environnement` (outil absent, réseau refusé), `secret` (clé ou compte manquant) ou `decision` (choix que seule la personne peut faire). Réessayer ne servirait à rien : la tranche est bloquée dès le premier échec.

## Paliers (moyens engagés selon l'essai)

| Essai | Moyens |
|---|---|
| 1 | agent `plugin-appforge:developpeur`, normal |
| 2 | même agent ; il écrit d'abord le diagnostic de l'échec précédent, puis réfléchit davantage |
| 3 | agent `plugin-appforge:developpeur-renfort` : contexte neuf, aucun souvenir des essais ratés ; meilleur modèle seulement si `plan.meilleur_modele_autorise` vaut `true` |

Après 3 essais : bloquée. On ne baisse jamais l'exigence pour faire passer une tranche : pas de test supprimé, désactivé ou affaibli, pas de critère réinterprété.

## Bac à sable

Chaque commande peut tourner dans son propre bac à sable, sans réseau partagé avec les autres. Conséquences :

- ne jamais lancer un serveur dans une commande et l'interroger dans une autre ;
- les tests démarrent l'application eux-mêmes (`webServer` de Playwright) ;
- pour regarder l'application : `appforge capture page --avec-serveur "…"`, ou `appforge avec-serveur --serveur "npm run dev -- --port {PORT}" -- node script.mjs` (le script reçoit l'adresse dans `APP_URL`).

Une commande à la fois : les commandes enchaînées (`&&`, `;`, boucles) demandent une permission ou sont refusées.
