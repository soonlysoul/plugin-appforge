# Conventions — {{NOM}}

> Règles de code du projet, pièges déjà rencontrés et grille de revue de l'évaluateur.
> Alimenté au départ depuis la fiche de la stack, puis complété à chaque jalon.

## Organisation du code
- Une fonctionnalité = un dossier `src/features/<nom>/` avec son `feature.json` et un `index.ts` qui expose ce que les autres peuvent utiliser.
- Une fonctionnalité n'importe une autre fonctionnalité que par son `index.ts`.
- Le code partagé (`src/shared/`) n'importe aucune fonctionnalité.
- Pas de dépendances en boucle. Vérifié par `npm run architecture`.

## Règles de code
{{Recopiées depuis la fiche de la stack.}}

## Pièges rencontrés
<!-- Format : - (date, tranche) Le piège — comment l'éviter. -->

## Grille de revue de l'évaluateur
{{Recopiée depuis la fiche de la stack, complétée au fil du projet.}}
