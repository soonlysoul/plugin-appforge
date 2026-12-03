# Fiche de stack — Expo (application mobile, ou mobile + web)

Pour : `stack: expo`. Un seul code pour iPhone, Android et, si besoin, le web. Données sur l'appareil (SQLite) par défaut.

## Ce qu'il faut dire à l'utilisateur dès le départ

- Claude vérifie l'application dans un navigateur au format téléphone : c'est fidèle pour les écrans et les parcours, pas pour tout ce qui est propre au téléphone (appareil photo, notifications, gestes).
- À chaque jalon, l'essai se fait **sur son propre téléphone** avec l'application gratuite Expo Go (un code à scanner). C'est une tranche de type `humain`.
- Publier dans les magasins d'applications demande des comptes payants : jamais fait sans accord, et hors des jalons de construction.

## Créer le socle (première tranche, type `socle`)

```bash
npx create-expo-app@latest socle-tmp --yes
```

Puis remonter le contenu de `socle-tmp/` à la racine sans écraser `AGENTS.md`, `CLAUDE.md`, `.gitignore`, `.claude/`, et supprimer `socle-tmp/`. Ranger les écrans dans `src/app/` (Expo Router l'accepte) et retirer les écrans d'exemple du gabarit.

```bash
npx expo install expo-sqlite react-dom react-native-web
npm install --save-dev @playwright/test dependency-cruiser jest-expo
npx playwright install chromium
appforge etat modele dependency-cruiser.cjs
appforge etat modele stacks/expo/playwright.config.ts
appforge design tokens --ts src/shared/tokens.ts
```

- Garder la version de TypeScript installée par le gabarit Expo (série 6). Ne pas passer à TypeScript 7.0 : le contrôle d'architecture analyserait 0 fichier.
- Toujours `npx expo install <paquet>` pour les paquets Expo et React Native (il choisit la version compatible), jamais `npm install`.

Scripts à mettre dans `package.json` :

```json
{
  "typecheck": "tsc --noEmit",
  "test": "jest --passWithNoTests",
  "e2e": "playwright test",
  "architecture": "appforge architecture",
  "design": "appforge design verifier",
  "verifier": "npm run typecheck && npm run lint && npm run architecture && npm run design && npm run test && npm run e2e"
}
```

Le socle est fini quand : `npm run verifier` passe ; l'accueil affiche le nom de l'application avec les tokens ; `tests/e2e/socle.spec.ts` le vérifie dans la version web ; `git commit` fait.

## Structure

```
src/app/                    écrans (Expo Router : src/app/index.tsx, src/app/liste.tsx, src/app/_layout.tsx)
src/features/<nom>/         une fonctionnalité : composants, logique, index.ts, feature.json
src/data/                   accès à la base : db.ts, <entite>.ts
src/shared/                 composants communs ; tokens.ts (généré, ne pas modifier à la main)
tests/e2e/<nom>.spec.ts     parcours joués dans la version web
```

## Design

- Pas de CSS : les styles sont des objets (`StyleSheet.create`). Toutes les valeurs viennent de `src/shared/tokens.ts` (`tokens.couleur.primaire`, `tokens.espace[4]`). Aucune couleur en dur.
- Quand `projet/maquette/tokens.css` change : `appforge design tokens --ts src/shared/tokens.ts`.
- Zones tactiles d'au moins 44 points ; respecter les marges de sécurité de l'écran (`SafeAreaView`).
- Chaque élément interactif porte un libellé d'accessibilité et un `testID` stable.

## Données

- `expo-sqlite` : `openDatabaseAsync('app.db')`, tables créées au démarrage avec `CREATE TABLE IF NOT EXISTS`, requêtes préparées avec paramètres.
- La version web d'`expo-sqlite` demande une configuration particulière ; si elle pose problème, isoler l'accès aux données derrière `src/data/` et fournir pour le web une implémentation en mémoire persistée dans `localStorage` (`db.web.ts`). Le noter comme décision.
- Partager des données entre plusieurs personnes ou appareils demande un service en ligne : ce n'est jamais ajouté sans décision explicite de l'utilisateur (compte à créer, coût possible).

## Tests

- **Parcours** : Playwright sur la version web, format téléphone. Sélecteurs par rôle, texte visible ou `getByTestId`.
- **Logique** : Jest (`jest-expo`), fichiers `*.test.ts` à côté du code.
- **Sur le vrai téléphone** : une tranche `humain` par jalon — « lance `npx expo start`, scanne le code avec Expo Go, vérifie ces points : … ». Si le téléphone et l'ordinateur ne sont pas sur le même réseau : `npx expo start --tunnel`.
- Émulateur Android + Maestro : seulement si `/plugin-appforge:verifier-environnement` les trouve ; parcours dans `.maestro/`. Jamais requis.

## Voir l'application

- `appforge capture page --avec-serveur "npx expo start --web --port {PORT}" --chemin / --sortie projet/evaluations/captures/T-03-accueil.png --mobile`
- Pour l'utilisateur : `npx expo start`, puis scanner le code avec Expo Go ; ou touche `w` pour la version web.

## Commandes (à recopier dans AGENTS.md)

```bash
npx expo start       # lancer l'application (code à scanner avec Expo Go ; touche w pour le web)
npm run verifier     # tout vérifier : types, règles de code, architecture, design, tests
npm run e2e          # seulement les parcours enregistrés (version web)
```

## Règles de code (à recopier dans CONVENTIONS.md)

- TypeScript strict, pas de `any`. Composants React Native (`View`, `Text`, `Pressable`) : aucun élément HTML.
- Fichiers `.ios.tsx`, `.android.tsx`, `.web.tsx` seulement quand une plateforme l'exige vraiment.
- Paquets installés avec `npx expo install`. Pas de module natif qui sortirait d'Expo Go sans décision explicite.
- Textes dans la langue de l'application, identiques à la maquette.

## Pièges connus (à recopier dans CONVENTIONS.md)

- La version web n'est pas l'application native : ce qui passe dans le navigateur peut différer sur téléphone (clavier, défilement, marges).
- Un module natif absent d'Expo Go fait échouer l'essai sur téléphone alors que les tests web passent.
- `localhost` sur le téléphone n'est pas l'ordinateur : aucune adresse locale en dur.
- TypeScript 7.0 rend le contrôle d'architecture aveugle.

## Grille de revue de l'évaluateur (à recopier dans CONVENTIONS.md)

1. Chaque critère vérifié dans la version web au format téléphone, captures à l'appui.
2. Fidélité à la maquette : textes, ordre, états vide et erreur.
3. Les données survivent à la fermeture et à la réouverture.
4. Saisie invalide → message clair.
5. Zones tactiles suffisantes, libellés d'accessibilité présents.
6. `npm run verifier` passe en entier.
7. Ce qui n'a pas pu être vérifié hors d'un vrai téléphone est **écrit** dans le rapport et reporté dans la tranche `humain` du jalon.

## Réseau (bac à sable)

Domaines nécessaires : `registry.npmjs.org`, `cdn.playwright.dev`, `playwright.download.prss.microsoft.com`, `api.expo.dev`.
