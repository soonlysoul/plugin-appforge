# Fiche de stack — Next.js + SQLite (application web)

Pour : `stack: nextjs-sqlite`. Une seule application : les écrans, la logique et la base de données dans le même projet. Aucun compte, aucun service extérieur.

## Créer le socle (première tranche, type `socle`)

Le dossier contient déjà `projet/`, `AGENTS.md`, `CLAUDE.md`, `.claude/` : on crée Next.js dans un sous-dossier provisoire, puis on remonte les fichiers.

```bash
npx create-next-app@latest socle-tmp --yes --src-dir --disable-git
```

Puis : déplacer tout le contenu de `socle-tmp/` (y compris les fichiers cachés) à la racine **sans écraser** `AGENTS.md`, `CLAUDE.md`, `.gitignore` ni `.claude/` (si Next.js a créé son propre `AGENTS.md`, recopier ses consignes utiles à la fin du nôtre, sous un titre « Next.js »), et supprimer `socle-tmp/`.

```bash
npm install --save-dev typescript@^6 @playwright/test vitest dependency-cruiser
npx playwright install chromium
appforge etat modele dependency-cruiser.cjs
appforge etat modele stacks/nextjs-sqlite/playwright.config.ts
```

- `typescript@^6` est **obligatoire** : avec TypeScript 7.0, le contrôle d'architecture analyse 0 fichier sans le dire.
- Si `npx playwright install chromium` est refusé ou échoue, le dire à l'utilisateur : c'est un blocage de type `environnement`, pas une raison de supprimer les tests.

Scripts à mettre dans `package.json` (garder `dev`, `build`, `start`, `lint` créés par Next.js) :

```json
{
  "typecheck": "tsc --noEmit",
  "test": "vitest run --passWithNoTests",
  "e2e": "playwright test",
  "architecture": "appforge architecture",
  "design": "appforge design verifier",
  "verifier": "npm run typecheck && npm run lint && npm run architecture && npm run design && npm run test && npm run e2e"
}
```

Le socle est fini quand : `npm run verifier` passe ; la page d'accueil affiche le nom de l'application avec les tokens du design ; un premier test `tests/e2e/socle.spec.ts` ouvre l'accueil et vérifie ce nom ; `git commit` fait.

## Structure

```
src/app/                    écrans (un dossier par adresse : src/app/liste/page.tsx) et src/app/api/ si besoin
src/features/<nom>/         une fonctionnalité : composants, actions, logique, index.ts (ce que les autres peuvent utiliser), feature.json
src/data/                   accès à la base : db.ts (connexion + création des tables), <entite>.ts (lectures et écritures)
src/shared/                 composants et fonctions utilisés par plusieurs fonctionnalités ; tokens
tests/e2e/<nom>.spec.ts     un fichier de parcours par fonctionnalité
src/features/<nom>/*.test.ts  tests de la logique (Vitest), à côté du code
data/                       fichiers de la base (hors git)
```

- `src/app/**/page.tsx` reste mince : il assemble des composants exportés par les `index.ts` des fonctionnalités.
- Chaque `src/features/<nom>/` a son `feature.json` (`appforge etat modele feature.json` montre le format ; le copier dans le dossier et le remplir).

## Design

- Recopier `projet/maquette/tokens.css` dans `src/app/tokens.css` et l'importer dans `src/app/globals.css` (`@import "./tokens.css";`). Quand les tokens changent, refaire la copie : la maquette reste la source.
- Styles : classes Tailwind **branchées sur les tokens** (`bg-[var(--couleur-fond)]`, ou mieux un bloc `@theme inline` dans `globals.css` qui déclare `--color-fond: var(--couleur-fond);` pour écrire `bg-fond`). Jamais de couleur Tailwind toute faite (`bg-blue-500`) ni de valeur en dur.
- Reproduire la maquette écran par écran : mêmes textes, même hiérarchie, mêmes états (vide, erreur).

## Données (SQLite)

- Module intégré `node:sqlite` (aucune dépendance à compiler) : `import { DatabaseSync } from 'node:sqlite'`. Demande Node 22.13 ou plus.
- `src/data/db.ts` : ouvre le fichier `process.env.DATABASE_FILE ?? './data/app.db'`, crée le dossier s'il manque, crée les tables avec `CREATE TABLE IF NOT EXISTS`, et exporte une seule connexion (gardée sur `globalThis` pour survivre au rechargement à chaud).
- Accès à la base **uniquement côté serveur** : composants serveur, « server actions » (`'use server'`) ou routes `src/app/api`. Jamais dans un fichier `'use client'`.
- Toujours des requêtes préparées avec paramètres (`db.prepare('… WHERE id = ?').get(id)`), jamais de texte collé dans la requête.
- Après une écriture, rafraîchir l'écran concerné (`revalidatePath('/liste')`).
- Les tests utilisent `./data/tests.db` (réglé dans `playwright.config.ts`) ; chaque fichier de test remet les données dont il a besoin dans un état connu.

## Tests

- **Parcours** (`tests/e2e/*.spec.ts`, Playwright) : un `test.describe` par fonctionnalité, titres en français écrits comme des phrases (« on peut cocher un article »). Sélecteurs par rôle et par texte visible (`getByRole`, `getByLabel`, `getByText`), jamais par classe CSS. Un test par critère d'acceptation, états vide et erreur compris.
- **Logique** (`*.test.ts`, Vitest) : toute règle de calcul ou de validation (doublons, totaux, dates) a ses tests, cas limites compris.
- La preuve d'une tranche est en général `npm run verifier` : toute la suite, pour voir aussi les régressions.

## Voir l'application

- Dans les tests : Playwright démarre l'application tout seul.
- Pour regarder un écran : `appforge capture page --avec-serveur "npm run dev -- --port {PORT}" --chemin /liste --sortie projet/evaluations/captures/T-03-liste.png --mobile` (démarre, capture, arrête).
- Pour l'utilisateur : `npm run dev`, puis ouvrir l'adresse affichée (http://localhost:3000).

## Commandes (à recopier dans AGENTS.md)

```bash
npm run dev          # lancer l'application (http://localhost:3000)
npm run verifier     # tout vérifier : types, règles de code, architecture, design, tests
npm run e2e          # seulement les parcours enregistrés
npm run test         # seulement les tests de logique
```

## Règles de code (à recopier dans CONVENTIONS.md)

- TypeScript strict, pas de `any`. Composants serveur par défaut ; `'use client'` seulement pour l'interactivité.
- Formulaires : « server actions » avec validation côté serveur ; message d'erreur affiché près du champ.
- Textes de l'interface dans la langue de l'application, identiques à la maquette.
- Pas de nouvelle dépendance sans nécessité ; chaque ajout est noté dans `QUESTIONS.md` (« À valider »).
- Aucun appel à un service extérieur sans tranche prévue pour cela.

## Pièges connus (à recopier dans CONVENTIONS.md)

- TypeScript 7.0 rend le contrôle d'architecture aveugle : garder `typescript@^6`.
- Next.js met en cache : après une écriture, sans `revalidatePath`, l'écran affiche l'ancienne donnée.
- `node:sqlite` n'existe que côté serveur : l'importer dans un composant client casse la construction.
- La base de tests persiste entre deux lancements : un test qui suppose une base vide doit la vider lui-même.
- Le port 3000 peut être pris : les tests utilisent leur propre port (3210).

## Grille de revue de l'évaluateur (à recopier dans CONVENTIONS.md)

1. Chaque critère d'acceptation est vérifié **dans l'application qui tourne**, pas seulement en lisant le code.
2. L'écran ressemble à la maquette : textes, ordre, états vide et erreur, format téléphone et ordinateur.
3. Les données survivent à un rechargement de la page.
4. Une saisie invalide (vide, trop longue, doublon) donne un message clair, pas une page d'erreur.
5. Les tests vérifient un résultat visible, pas seulement « la page s'ouvre ».
6. `npm run verifier` passe en entier : aucune régression sur les tranches précédentes.
7. `feature.json` à jour ; rien de construit hors de la tranche.

## Réseau (bac à sable)

Domaines nécessaires : `registry.npmjs.org`, `cdn.playwright.dev`, `playwright.download.prss.microsoft.com`. Les polices sont celles du système : aucun téléchargement.
