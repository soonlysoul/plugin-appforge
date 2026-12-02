# 05 — Comprendre le code : graphe de compréhension, frontières, décisions, tests

Notes de recherche vérifiées le **2026-12-02** (sources en ligne + petites expériences locales dans le scratchpad).
Légende : **[testé]** = vérifié par une expérience locale ce jour ; **[doc]** = lu dans la source citée ; **[npm]** = `npm view` ce jour.

## 0. Versions et licences relevées (registre npm, 2026-12-02)

| Paquet | Version | Licence | Dernière publication | Remarque |
|---|---|---|---|---|
| dependency-cruiser | 18.9.0 | MIT | 2026-11-22 | Node `^22 \|\| ^24 \|\| >=26` |
| eslint-plugin-boundaries | 7.4.5 | MIT | 2026-11-25 | |
| @softarc/sheriff-core | 0.20.1 | MIT | 2026-11-21 | encore en 0.x |
| knip | 6.50.0 | ISC | 2026-12-01 | code mort, pas frontières |
| madge | 8.0.0 | MIT | **2024-08-05** | plus publié depuis 2 ans |
| skott | 0.35.12 | MIT | 2026-09-11 | 0.x |
| steiger (linter Feature-Sliced Design) | 0.10.0 | MIT | 2026-11-09 | 0.x |
| likec4 | 1.61.1 | MIT | 2026-11-23 | 203 Mo de node_modules [testé] |
| cytoscape | 3.35.0 | MIT | 2026-11-10 | aucune dépendance |
| cytoscape-dagre | 4.1.0 | MIT | 2026-11-10 | |
| @dagrejs/dagre | 3.1.4 | MIT | 2026-11-24 | (`dagre` 0.8.5 = ancien paquet, 2022) |
| cytoscape-fcose | 2.2.0 | MIT | 2023-01-17 | dépend de cose-base + layout-base |
| cytoscape-elk | 2.4.0 | MIT | 2026-11-10 | |
| elkjs | 0.12.2 | **EPL-2.0 OR GPL-3.0-or-later** | 2026-11-25 | pas MIT |
| cytoscape-expand-collapse | 4.1.1 | MIT | 2024-08-28 | |
| d3 / d3-force | 7.9.2 / 3.0.1 | ISC | 2026-11 | |
| vis-network | 10.1.5 | Apache-2.0 OR MIT | 2026-11-08 | |
| sigma / graphology | 4.0.6 / 0.26.0 | MIT | 2026-11 / 2025-01 | |
| mermaid | 12.4.1 | MIT | 2026-12-01 | v13 alpha annoncée |
| @mermaid-js/mermaid-cli | 12.2.0 | MIT | 2026-11-02 | |
| @playwright/test | 1.65.2 | Apache-2.0 | 2026-12-02 | |
| typescript | **7.0.2** (`latest`), 7.1.0-beta | Apache-2.0 | | voir piège §1.6 |

---

## 1. dependency-cruiser

Sources : https://github.com/sverweij/dependency-cruiser — `doc/cli.md`, `doc/rules-reference.md`, `doc/options-reference.md`, `doc/faq.md`.

### 1.1 Ce que c'est
Analyse statique des imports (JS/TS/JSX/TSX, ESM/CJS, imports dynamiques à chaîne statique), validation contre des règles, et rapports. Version 18.9.0, MIT. Ne fournit pas de compilateur : il utilise le `typescript` installé dans le projet.

### 1.2 Commandes utiles
```bash
npx depcruise --init                       # questionnaire, écrit .dependency-cruiser.(c)js
npx depcruise src                          # reporter par défaut "err" ; code de sortie = nb d'erreurs
npx depcruise src --output-type json > .comprendre/deps.json
npx depcruise src -T mermaid --collapse "^src/(features|app)/[^/]+"
npx depcruise src -T archi                 # dot, replié au niveau dossiers
npx depcruise-fmt -T mermaid deps.json     # reformater un JSON existant sans ré-analyser
npx depcruise src --affected main          # modules touchés depuis une révision git
npx depcruise src --cache                  # node_modules/.cache/dependency-cruiser
npx depcruise src --ignore-known           # ignorer les violations d'une baseline
npx depcruise --info                       # transpileurs détectés
```
Le fichier de config (`.dependency-cruiser.js/.cjs/.mjs/.json`) est pris automatiquement depuis la v13 [doc].

### 1.3 Reporters (`--output-type` / `-T`) [doc cli.md]
`err` (défaut), `err-long`, `json`, `anon`, `text`, `markdown`, `html` (matrice), `err-html`, `csv`, `metrics`, `baseline`, `teamcity`, `azure-devops`, `null`, et graphes : `dot`, `ddot` (dossiers), `archi`/`cdot` (replié), `flat`/`fdot`, `mermaid`, `d2`, `dot-webpage` (ex-`x-dot-webpage` ; nécessite GraphViz). `depcruise-wrap-stream-in-html` est déprécié.

- `dot`/`archi`/`ddot` produisent du texte GraphViz : il faut le binaire `dot` pour obtenir un SVG — **à éviter** pour un public non-développeur (dépendance système).
- `mermaid` : limité par le format (dixit la doc) ; noms minifiés par défaut.

### 1.4 Schéma JSON (constaté) [testé]
```jsonc
{
  "modules": [{
    "source": "src/features/panier/total.ts",
    "dependencies": [{
      "module": "@/features/catalogue",              // tel qu'écrit dans le code
      "resolved": "src/features/catalogue/index.ts", // chemin réel
      "dependencyTypes": ["aliased","aliased-tsconfig","aliased-tsconfig-paths","local","import"],
      "moduleSystem": "es6", "dynamic": false, "coreModule": false,
      "followable": true, "couldNotResolve": false, "matchesDoNotFollow": false,
      "circular": false,            // si true : "cycle": [{name, dependencyTypes}]
      "valid": true                 // si false : "rules": [{severity, name}]
    }],
    "dependents": ["src/features/panier/index.ts"],
    "orphan": false, "valid": true
  }],
  "summary": {
    "violations": [{ "type": "dependency", "from": "...", "to": "...", "unresolvedTo": "...",
                     "dependencyTypes": [], "rule": { "severity": "error", "name": "..." } }],
    "error": 3, "warn": 0, "info": 0, "ignore": 0, "advisedExitCode": 3,
    "totalCruised": 8, "totalDependenciesCruised": 10,
    "optionsUsed": {}, "ruleSetUsed": {}, "environment": {}
  }
}
```
Les paquets npm apparaissent comme modules `node_modules/<pkg>/...` avec `dependencyTypes` `npm`, `npm-dev`, etc. → c'est la source automatique des nœuds « service externe » (stripe, @supabase/supabase-js, expo-notifications…).

### 1.5 Repli par dossiers
- `--collapse <chiffre>` (profondeur) ou `--collapse "<regex>"` ; fonctionne avec tous les reporters [doc].
- [testé] `--collapse 3` avec `-T mermaid` donne des nœuds à libellé vide (`3[" "]`) ; la forme regex `--collapse "^src/(features|app)/[^/]+"` donne un résultat propre (`panier`, `catalogue`). Préférer la regex.
- Pour notre graphe, **ne pas** dépendre du repli de depcruise : replier nous-mêmes à partir du JSON complet (on a besoin des fichiers pour « où modifier »).

### 1.6 Règle de frontières entre fonctionnalités [testé — détecte bien les 3 violations plantées]
```js
// .dependency-cruiser.cjs
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: "pas-de-cycle", severity: "error", from: {}, to: { circular: true } },
    {
      name: "fonctionnalite-via-index-seulement",
      comment: "Une fonctionnalité n'utilise une autre fonctionnalité que par son index.ts public.",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: {
        path: "^src/features/([^/]+)/",
        pathNot: ["^src/features/$1/", "^src/features/[^/]+/index\\.(ts|tsx)$"],
      },
    },
    {
      name: "ecrans-via-index-seulement",
      severity: "error",
      from: { path: "^src/app/" },
      to: { path: "^src/features/[^/]+/", pathNot: "^src/features/[^/]+/index\\.(ts|tsx)$" },
    },
    {
      name: "partage-n-importe-pas-les-fonctionnalites",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(features|app)/" },
    },
    {
      name: "fonctionnalite-n-importe-pas-les-ecrans",
      severity: "error",
      from: { path: "^src/(features|shared)/" },
      to: { path: "^src/app/" },
    },
    { name: "pas-d-import-introuvable", severity: "error", from: {}, to: { couldNotResolve: true } },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,                 // voit aussi les `import type`
    tsConfig: { fileName: "tsconfig.json" },    // alias `@/*`
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types", "react-native"],
      extensions: [".ios.tsx", ".native.tsx", ".tsx", ".ts", ".js", ".jsx", ".json"], // Expo
    },
  },
};
```
Mécanisme : groupe capturant dans `from.path`, réutilisé en `$1` dans `to.pathNot` (documenté, exemple officiel « no-inter-ubc »). `path` = **regex**, pas glob, avec `/` même sous Windows.

Sortie constatée :
```
error pas-de-cycle: src/features/panier/index.ts → …/total.ts → src/shared/fmt.ts → …/index.ts
error partage-n-importe-pas-les-fonctionnalites: src/shared/fmt.ts → src/features/panier/index.ts
error fonctionnalite-via-index-seulement: src/features/panier/total.ts → src/features/catalogue/internal/prix.ts
x 3 dependency violations (3 errors, 0 warnings). 8 modules, 10 dependencies cruised.   (exit=3, 0,8 s)
```

### 1.7 Pièges
1. **TypeScript 7.0 [testé, piège majeur]** : `npm i -D typescript` installe aujourd'hui 7.0.2. depcruise 18.9 exige `>=2 <7.0.0 || >=7.1.0 <8`. Avec TS 7.0 il affiche un avertissement `missing-tsc-transpiler`, analyse **0 module** et sort avec **le code 0** (« no dependency violations found (0 modules…) »). Un agent croirait que tout va bien. Parades : épingler `typescript@^6` (ou ≥ 7.1 quand stable) ; **faire échouer le script si `summary.totalCruised === 0`** ou inférieur au nombre de fichiers `src/**/*.ts(x)`.
2. Sans `tsPreCompilationDeps: true`, les `import type` sont invisibles (et l'analyse TS est plus lente d'après la FAQ).
3. Alias `@/…` : exige `options.tsConfig`. [testé] résolu correctement avec `moduleResolution: "bundler"`.
4. Expo/React Native : les fichiers `.ios.tsx`/`.android.tsx`/`.native.tsx` ne sont résolus que si on ajoute ces extensions ; [testé] `./btn` → `btn.ios.tsx`, et `btn.android.tsx` devient « orphelin ». Aucune prise en charge dédiée de React Native/Next.js n'est documentée.
5. Routage par fichiers (Next `app/**/page.tsx`, Expo Router `app/**`) : personne n'importe ces fichiers → une règle `no-orphans` doit les exclure. Les liens entre écrans (`<Link href>`, `router.push`) **ne sont pas des imports** → invisibles (voir §4.5).
6. Appels réseau (`fetch('/api/…')`, server actions appelées par formulaire, webhooks) : invisibles aussi.
7. Imports dynamiques à expression variable : non résolus.
8. Vitesse : < 1 s sur le mini-projet [testé]. Pour de vrais projets : `--cache`, `doNotFollow: node_modules`, limiter `extensions`, parser `swc` possible [doc FAQ]. Pas de mesure faite sur un gros dépôt.

### 1.8 Alternatives pour les frontières

| Outil | Principe | Pour | Contre |
|---|---|---|---|
| **dependency-cruiser** | CLI + regex | un seul outil pour **règles ET données du graphe** ; code de sortie ; JSON riche ; baseline | regex à écrire ; piège TS 7.0 ; pas de retour dans l'éditeur |
| **eslint-plugin-boundaries 7.4.5** | règle ESLint `boundaries/dependencies` | erreur à l'endroit de l'import, dans l'éditeur et `next lint`/`expo lint` ; fonctionne aussi avec Oxlint [doc] | API en forte évolution : `element-types`, `entry-point`, `external`, `no-private` **dépréciés** au profit de `dependencies` + sélecteurs objets (`fileInternalPath`, `captured`) — les exemples du web (et la mémoire de Claude) sont souvent périmés ; dépend d'un resolver d'imports pour les alias ; ne fournit pas le graphe |
| ESLint `no-restricted-imports` (natif) | motifs gitignore | zéro dépendance ; suffisant pour « pas d'import profond » (`@/features/*/*`) | ne sait pas dire « sauf ma propre fonctionnalité » sans `overrides` par dossier ; contournable par chemins relatifs |
| **Sheriff 0.20.1** | `index.ts` = API publique d'un module, tags + `depRules` dans `sheriff.config.ts`, CLI (`init`, vérification, liste, export du graphe) + plugin ESLint | modèle mental très proche du nôtre (barrel = API) ; « zéro dépendance » hors TypeScript | 0.x ; noms de paquets ambigus (`@softarc/*` sur npm, le README cite `@sheriff-arch/*`) ; docs détaillées non récupérées (404) |
| knip 6.50 | fichiers/exports/dépendances inutilisés | bon complément (« ménage ») | pas un outil de frontières |
| madge 8.0.0 | graphe + cycles | simple | pas de règles ; non publié depuis 08/2024 |
| skott 0.35 | graphe + appli web | joli | 0.x, pas de règles de frontières déclaratives |
| steiger 0.10 | linter Feature-Sliced Design | règles toutes faites | impose FSD (couches trop nombreuses pour un débutant), 0.x |

**Le plus simple et robuste pour un projet piloté par un agent** : dependency-cruiser seul, lancé par un script npm (`npm run verifier:structure`) et par un hook (Stop/PostToolUse) — un fichier de config, une commande, un code de sortie, des messages en français via les noms de règles, et le même JSON alimente le graphe. Ajouter `eslint-plugin-boundaries` seulement si on veut l'erreur dans l'éditeur ; ce serait une deuxième source de vérité à synchroniser.

---

## 2. C4 et LikeC4

Sources : https://c4model.com, https://c4model.com/diagrams/system-context, https://c4model.com/diagrams/container, https://github.com/likec4/likec4, https://likec4.dev/tooling/cli/.

### 2.1 Modèle C4 (Simon Brown ; site sous CC BY 4.0)
- 4 abstractions : système logiciel → conteneur → composant → code.
- **Contexte système** : le système est une boîte au centre, entourée de ses utilisateurs et des systèmes externes. Peu de détail, pas de technologie. « It's the sort of diagram that you could show to non-technical people. » Recommandé pour toutes les équipes.
- **Conteneurs** : « a container is an application or a data store » (site web, appli mobile, base, stockage de fichiers — rien à voir avec Docker). Montre la répartition des responsabilités et les grands choix techniques. Public : personnes techniques. Recommandé pour toutes les équipes.
- Composants / code : optionnels.

Correspondance pour nous : niveau « **Ce que fait l'app** » ≈ contexte (personnes, app, services externes) + fonctionnalités et écrans ; niveau « **Comment c'est construit** » ≈ conteneurs (appli web Next, appli mobile Expo, API/serveur, base de données, stockage) + dossiers. À reprendre de C4 : un titre, une légende, une phrase de description par boîte, **un verbe sur chaque flèche**.

### 2.2 LikeC4 1.61.1 (MIT, ~6,2k étoiles)
- DSL d'architecture (`specification` / `model` / `views`) inspiré de Structurizr ; CLI : `start`, `build`, `preview`, `export png|jpg|json|drawio|markdown`, `gen mermaid|dot|d2|plantuml|react|webcomponent|model`, `validate`, `format`, `mcp`, `lsp`.
- **Export HTML autonome : oui**, `likec4 build --output-single-file` [doc] .
- [testé] modèle de 6 éléments, 2 vues : build en ~4 s, `dist/index.html` de **4,06 Mo** (1,25 Mo gzip), JS et CSS inlinés. Mais le fichier référence encore des ressources en ligne : polices IBM Plex via `cdn.jsdelivr.net/fontsource` et import paresseux de `mermaid` depuis jsDelivr (plus `kroki.io` pour les exports D2/PlantUML). Hors ligne, la police retombera sur une police système ; **l'affichage réel en `file://` n'a pas été vérifié dans un navigateur**.
- Mise en page via Graphviz WASM embarqué ; Playwright requis seulement pour `export png`.

### 2.3 Surdimensionné ?
Oui pour notre besoin :
- LikeC4 ne lit pas le code : il faudrait générer le DSL depuis le JSON de depcruise — une couche de plus, avec un langage en plus que l'agent doit maintenir.
- L'interface générée (navigateur de vues, vocabulaire d'architecte, en anglais) n'est pas conçue pour un non-développeur, et n'a pas nos champs « explication / où modifier / niveaux de lecture ».
- 203 Mo de dépendances de dev et 4 Mo de sortie pour un graphe de 15–40 nœuds.

À retenir de LikeC4 : l'idée de **vues** multiples sur un seul modèle, le zoom par boîte, et `likec4 mcp`. Décision : JSON maison + page HTML maison.

---

## 3. DeepWiki, deepwiki-open, Graphify

### 3.1 DeepWiki (Cognition/Devin)
Source : https://docs.devin.ai/work-with-devin/deepwiki
- Wiki généré automatiquement par dépôt : pages de documentation, diagrammes d'architecture, liens vers le code source, résumé ; « Ask Devin » s'appuie dessus. Version publique gratuite pour dépôts GitHub publics sur deepwiki.com ; serveur MCP DeepWiki mentionné (outils non listés sur la page).
- Niveaux d'effort bas/moyen/élevé (moyen ≈ 5–10 ACU, élevé ≈ 20–40 ACU par wiki).
- Pilotage par **`.devin/wiki.json`** : `repo_notes[]` (`content`, `author?`) et `pages[]` (`title`, `purpose`, `parent?`, `page_notes?`) ; limites 30 pages (80 entreprise), 100 notes, 10 000 caractères par note. Quand le fichier existe, DeepWiki génère exactement les pages listées.
- Service hébergé, en anglais, pour développeurs ; pas de fichier hors ligne.
- **Idée à reprendre** : un petit fichier de pilotage versionné dans le dépôt (titre + intention par page) qui contraint la génération.

### 3.2 deepwiki-open (AsyncFuncAI)
Source : https://github.com/AsyncFuncAI/deepwiki-open (MIT, ~18,5k étoiles, 214 issues ouvertes)
- Implémentation libre : analyse la structure, rédige la doc, crée des diagrammes, organise un wiki navigable et un « codemap » (visites guidées du code). Appli à héberger (frontend Next.js + backend Python sur le port 8001, données dans `~/.adalflow`), clés API de fournisseurs LLM, Docker/Helm.
- Le README actuel est devenu très court : les détails du pipeline (embeddings/RAG, DeepResearch) n'ont pas pu être confirmés aujourd'hui (voir §Introuvable).
- Pertinence : faible (serveur à faire tourner, public développeur). Idée à reprendre : « visites guidées ».

### 3.3 Graphify
Sources : https://github.com/Graphify-Labs/graphify (dépôt cloné ce jour, `pyproject.toml` version **0.9.125**, licences Apache-2.0 + MIT, ~156k étoiles affichées), paquet PyPI **`graphifyy`** (deux y). De nombreux forks/miroirs existent ; le dépôt canonique semble être Graphify-Labs.
- Skill/CLI Python (`uv tool install graphifyy`, `graphify install`, puis `/graphify .`) pour ~20 assistants (Claude Code, Cursor, Codex, Gemini CLI…).
- Extraction : passe **déterministe** tree-sitter (~40 langages, sans LLM, locale) + passe **sémantique** par LLM pour docs/PDF/images. Chaque arête est étiquetée `EXTRACTED` (explicite dans la source) ou `INFERRED`. Regroupement en communautés (Leiden, repli Louvain). Les commentaires `# NOTE:` / `# WHY:` et citations d'ADR deviennent des nœuds « rationale ».
- Sorties dans `graphify-out/` : `graph.html` (graphe force-dirigé cliquable, filtre, recherche ; au-delà de 5 000 nœuds, vue agrégée par communauté), `graph.json`, `GRAPH_REPORT.md` (concepts clés, « god nodes », connexions surprenantes, questions suggérées), `--wiki`, export Mermaid « callflow ».
- [testé par lecture du code] `graph.html` charge **vis-network depuis unpkg** (`https://unpkg.com/vis-network@9.1.6/standalone/umd/vis-network.min.js`) → **pas autonome hors ligne**.
- Hooks : reconstruction au commit/checkout ; sur Claude Code, hook avant les outils de recherche qui pousse l'assistant vers le graphe ; mode `--strict` qui peut refuser Read/Grep ; serveur MCP `graphify-mcp` (+ offre hébergée payante, README très promotionnel).
- Pertinence : c'est un graphe **pour l'IA** (réduire la relecture), au grain fonction/classe, avec des « communautés » nommées automatiquement — illisible pour un non-développeur.
- **À reprendre** : (1) l'étiquette de provenance par arête (extrait du code vs déduit par l'IA) ; (2) le rapport Markdown à côté du HTML ; (3) cache + mise à jour incrémentale ; (4) les commentaires « pourquoi » reliés aux nœuds. **À éviter** : CDN, layout force-dirigé « boule de poils », hooks qui bloquent Read/Grep, dépendance Python dans un projet TypeScript.

---

## 4. Approche proposée : JSON depcruise + descriptions de Claude → un seul HTML

### 4.1 Bibliothèques de rendu (tailles mesurées sur les fichiers minifiés publiés) [testé]

| Bibliothèque | Fichier | Brut | gzip | Licence | Nœuds composés | Notes |
|---|---|---|---|---|---|---|
| **cytoscape 3.35.0** | `dist/cytoscape.min.js` | 443 ko | 138 ko | MIT | **oui, natif** (`data.parent`) | UMD, `<script>` simple, 0 dépendance, rendu canvas |
| cytoscape-dagre 4.1.0 | `dist/cytoscape-dagre.min.js` | 46 ko | 16 ko | MIT | oui | n'a plus de dépendance déclarée (dagre embarqué) ; [testé] layout LR avec parent composé OK en mode headless |
| cytoscape-fcose 2.2.0 (+cose-base, layout-base) | 3 fichiers non minifiés | 57+119+148 ko | ~70 ko | MIT | oui (son point fort) | pas mis à jour depuis 01/2023 |
| cytoscape-expand-collapse 4.1.1 | | 31 ko | 9 ko | MIT | plier/déplier | dernière version 08/2024 |
| cytoscape-elk 2.4.0 + elkjs 0.12.2 | `elk.bundled.js` | 1 649 ko | 479 ko | MIT + **EPL-2.0/GPL** | oui, meilleur routage d'arêtes | lourd, licence non-MIT → à éviter en inline |
| d3 7.9.2 complet | `d3.min.js` | 281 ko | 92 ko | ISC | non (à coder) | d3-force seul : 8 ko (+ d3-selection, zoom, drag) ; rendu SVG → accessible |
| vis-network 10.1.5 | `standalone/umd` | 654 ko | 155 ko | Apache-2.0 OR MIT | non (clusters seulement) | physique instable par défaut ; choisi par Graphify |
| sigma 4.0.6 + graphology | | 394+74 ko | 118 ko | MIT | non | WebGL, pensé pour des milliers de nœuds : inutile ici |
| mermaid 12.4.1 | `mermaid.min.js` | **5 758 ko** | 1 659 ko | MIT | sous-graphes | pas d'interaction riche ; trop lourd à inliner |
| @xyflow/react 13.0.3 | | — | — | MIT | sous-flux | exige React + bundler : hors sujet pour un fichier unique |

**Inlining** : MIT/ISC/Apache autorisent la copie dans le HTML **à condition de conserver l'avis de copyright et de licence** (garder le commentaire de bannière et/ou ajouter un bloc `<!-- Licences tierces -->` avec le texte MIT de Cytoscape et de cytoscape-dagre). Le plugin doit **embarquer les fichiers vendorisés** (`assets/vendor/cytoscape.min.js`…) : aucune requête réseau à la génération ni à la lecture. cytoscape + dagre ≈ 490 ko brut dans le HTML : acceptable.

### 4.2 Choix de mise en page pour petits graphes (10–60 nœuds)
- **dagre (hiérarchique, gauche→droite)** : le plus lisible pour « écran → fonctionnalité → donnée → service » ; déterministe (même code → même dessin, important pour la confiance). Faiblesse connue : placement approximatif avec nœuds composés imbriqués et arêtes parent↔enfant.
- **Positions calculées par nous (`preset`)** : colonnes fixes par type (Personnes | Écrans | Fonctionnalités | Données | Services externes), ordre vertical par barycentre. C'est ce que fait le gabarit `code-map` (bandes par couche). Zéro dépendance de layout, 100 % déterministe. **Option la plus robuste** pour < 40 nœuds.
- fcose : meilleur pour graphes composés sans direction ; non déterministe sans `randomize: false`, moins « lisible comme une histoire ».
- elk : meilleur rendu, mais poids + licence.
- d3-force / vis-network physics : à éviter (disposition qui bouge, pas d'ordre de lecture).

### 4.3 Accessibilité
- Cytoscape dessine dans un `<canvas>` : rien n'est exposé aux lecteurs d'écran ni au clavier ; aucune déclaration d'accessibilité trouvée dans sa doc. Bonne pratique générale (Neo4j, Cambridge Intelligence) : fournir une alternative textuelle et masquer le canvas (`aria-hidden`).
- Donc, quel que soit le moteur : la page doit contenir **la même information en HTML sémantique** — une liste/plan (`<nav>` + `<details>` par fonctionnalité : explication, « utilise », « est utilisé par », « où modifier »), un champ de recherche, navigation clavier, contraste suffisant, ne pas coder l'information par la seule couleur (forme + libellé), `prefers-reduced-motion`, mode impression. Cliquer un nœud = ouvrir la même fiche que dans la liste.
- Variante 100 % accessible : rendre nous-mêmes en **SVG** (comme le gabarit `code-map`) avec `role="img"`, `<title>`, `tabindex` sur chaque nœud. Avec des positions en colonnes (§4.2), c'est ~200 lignes de JS sans aucune bibliothèque.

### 4.4 Le gabarit `code-map` du plugin officiel `playground`
Source : https://github.com/anthropics/claude-plugins-official → `plugins/playground/skills/playground/templates/code-map.md` (commit 9555ab2 du 2026-12-01, lu en entier).
- Un seul fichier HTML, **CSS et JS inlinés, aucune dépendance externe** (« if CDN is down, playground is dead »).
- **SVG maison** : nœuds = rectangles arrondis (titre + sous-titre = chemin de fichier), connexions = courbes de Bézier avec marqueurs de flèche, **couches = bandes horizontales** (positions x/y écrites à la main), zoom +/−.
- Données : `nodes[{id,label,subtitle,x,y,w,h,layer,color}]`, `connections[{from,to,type,label}]`.
- Contrôles : préréglages de vue (« Full System », « Data Flow »…), cases par couche, filtres par type de connexion (couleur + style de trait), légende.
- **Clic sur un nœud → commentaire → prompt généré à copier** dans Claude (« **API Client** (src/api/client.ts) : je veux… »).
- Recommandation : 15–25 nœuds, 20–40 relations.
- Limites : les nœuds/relations sont **choisis et placés par Claude**, rien ne garantit la fidélité au code ; thème sombre ; pas de niveaux de lecture.
- **À reprendre** : fichier unique sans dépendance, bandes par couche, préréglages de vue, taille cible 15–25 nœuds, et surtout la boucle « je clique sur une boîte → j'écris ce que je veux changer → la page fabrique la demande à coller dans Claude » (idéal pour un non-développeur). **À corriger** : générer nœuds/arêtes depuis le code.

### 4.5 Rester fidèle au code : conventions de correspondance
Principe : **la structure (nœuds, arêtes, fichiers) vient uniquement du code ; Claude n'écrit que les textes.**

| Nœud | Détection automatique |
|---|---|
| `feature` | chaque dossier `src/features/<nom>/` (doit contenir `index.ts` et `feature.json`) |
| `screen` | routage par fichiers : Next `src/app/**/page.tsx` ; Expo Router `src/app/**/*.tsx` hors `_layout`, `+not-found`, `+html`. Route = chemin sans groupes `(…)` ; `[id]` = paramètre |
| `data` | fichiers d'une convention unique : `src/data/<entite>.ts` (ou tables du schéma Drizzle/Prisma/Supabase analysées par un petit lecteur dédié) |
| `service` | modules npm de la sortie depcruise présents dans une liste connue (`stripe`, `@supabase/*`, `resend`, `expo-notifications`, `openai`, `@anthropic-ai/sdk`…) + variables d'environnement lues ; les paquets inconnus restent masqués par défaut |
| `container` | `apps/web`, `apps/mobile`, `src/app/api/**` (serveur), base de données — déduit de la structure du dépôt |

| Arête | Détection |
|---|---|
| écran → fonctionnalité | import depcruise de `src/app/**` vers `src/features/<x>/index.ts` |
| fonctionnalité → fonctionnalité / donnée | imports depcruise repliés au dossier |
| fonctionnalité → service | import d'un paquet de la liste |
| écran → écran (navigation) | **non visible par depcruise** : passe complémentaire (API du compilateur TypeScript ou regex) sur `href="…"`, `router.push("…")`, `redirect("…")`, `<Link href>`. Liens dynamiques → marqués `provenance: "deduit"` |
| client → API | chaînes `fetch("/api/…")` : même passe, même réserve |

Manifeste par fonctionnalité — `src/features/<nom>/feature.json` (préféré à des commentaires frontmatter : validable par schéma, lisible par script sans parser le code) :
```json
{
  "id": "panier",
  "nom": "Panier",
  "resume": "Permet à la cliente de rassembler des articles avant de payer.",
  "explications": {
    "simple": "C'est le chariot du magasin : on y pose des articles, on peut en retirer.",
    "detaille": "Le panier est gardé sur l'appareil, puis envoyé au serveur au moment de payer."
  },
  "ouModifier": [
    { "quoi": "Le texte du bouton « Ajouter »", "fichier": "src/features/panier/BoutonAjouter.tsx" },
    { "quoi": "Le calcul du total", "fichier": "src/features/panier/total.ts" }
  ],
  "tests": ["tests/e2e/panier.spec.ts"],
  "decisions": ["D-0004"]
}
```
Garde-fous (script `comprendre:verifier`, lancé par hook et en CI) :
- chaque dossier `src/features/*` a un `feature.json` valide, et inversement ;
- chaque `ouModifier[].fichier` existe et appartient à la fonctionnalité ;
- empreinte (hash) des fichiers de la fonctionnalité stockée à la rédaction ; si le code change, la fiche est marquée « à relire » dans le graphe (jamais silencieusement fausse) ;
- **aucune arête ne provient du manifeste** ; une arête ajoutée par l'IA porte `provenance: "deduit"` et s'affiche en pointillés ;
- `totalCruised > 0` (piège TS 7.0).

### 4.6 Modèle de données proposé (`.comprendre/graphe.json`, inliné dans le HTML)
```jsonc
{
  "version": 1,
  "genereLe": "2026-12-02T10:00:00Z",
  "commit": "abc1234",
  "app": { "nom": "Paniers du marché", "resume": "…" },
  "niveaux": [
    { "id": "usage",        "titre": "Ce que fait l'app",      "types": ["personne","screen","feature","service"] },
    { "id": "construction", "titre": "Comment c'est construit", "types": ["container","feature","data","service","dossier"] }
  ],
  "noeuds": [{
    "id": "feature:panier",
    "type": "feature",                 // personne | screen | feature | data | service | container
    "parent": "container:web",         // nœud composé (optionnel)
    "nom": "Panier",
    "resume": "Une phrase, affichée dans la boîte.",
    "explications": { "simple": "…", "detaille": "…", "technique": "…" },   // niveaux de lecture
    "ouModifier": [{ "quoi": "…", "fichier": "src/features/panier/total.ts", "ligne": 12 }],
    "fichiers": ["src/features/panier/index.ts", "src/features/panier/total.ts"],
    "route": null,                     // pour screen : "/panier"
    "tests": ["tests/e2e/panier.spec.ts"],
    "decisions": ["D-0004"],
    "etat": { "descriptionAJour": true, "violations": 0, "empreinte": "sha256:…" },
    "provenance": "code"               // code | manifeste | deduit
  }],
  "liens": [{
    "id": "l12",
    "de": "screen:/panier", "vers": "feature:panier",
    "type": "utilise",                 // utilise | navigue | lit | ecrit | appelle
    "verbe": "affiche",                // libellé en clair sur la flèche (C4)
    "niveaux": ["usage","construction"],
    "preuves": [{ "fichier": "src/app/panier/page.tsx", "importe": "@/features/panier" }],
    "provenance": "code",
    "valide": true, "regle": null      // repris de depcruise (valid / rules[].name)
  }],
  "parcours": [{ "id": "commander", "titre": "Commander un panier", "etapes": ["screen:/", "screen:/panier", "service:stripe"] }]
}
```
Pipeline : `depcruise -T json` → script TS `construire-graphe` (replie, détecte écrans/routes/services, fusionne les `feature.json`, calcule les empreintes) → `graphe.json` → gabarit HTML (JS/CSS vendorisés inlinés + `<script type="application/json">`) → `COMPRENDRE.html`. Claude n'intervient que pour (ré)écrire les champs texte des manifestes signalés « à relire ».

Fonctions de la page : bascule de niveau (usage / construction), bascule de niveau de lecture (simple / détaillé / technique), fiche latérale, recherche, parcours pas à pas, surbrillance des voisins, flèches rouges = règle enfreinte, bouton « je veux changer ça » qui compose une demande à coller dans Claude (idée `code-map`), vue liste accessible, impression.

---

## 5. AGENTS.md, CLAUDE.md, `.claude/rules/`

Sources : https://agents.md ; https://code.claude.com/docs/en/memory (lu en entier ce jour).

### 5.1 AGENTS.md
- Markdown libre, **aucun champ obligatoire** ; « README pour agents ». Sections suggérées : aperçu, commandes de build/test, style de code, consignes de test, sécurité, conventions de commit/PR.
- Fichiers imbriqués possibles ; le plus proche du fichier édité l'emporte ; le prompt de l'utilisateur prime sur tout.
- Porté par l'Agentic AI Foundation (Linux Foundation) ; « 60k+ projets » ; outils listés : Codex, Jules, Cursor, Copilot coding agent, Gemini CLI, Zed, Windsurf, Devin, Aider, opencode, etc. **Claude Code n'est pas dans la liste du site agents.md.**

### 5.2 Claude Code lit-il AGENTS.md nativement ? **Oui, depuis la v2.1.277** [doc memory]
- Par défaut (`claude-md-or-agents-md`) : Claude lit `AGENTS.md` **seulement s'il n'y a aucun** `CLAUDE.md`, `.claude/CLAUDE.md` ou `CLAUDE.local.md` dans le dossier de travail ou au-dessus. S'il y a un CLAUDE.md, seul celui-ci est lu.
- Réglage « Project instructions » dans `/config` : `claude-md-or-agents-md` (défaut), `claude-md-and-agents-md`, `claude-md`, `managed-only`. Réglable aussi via `pluginConfigs` → `cc-plugin-agents-md@builtin` (plugin intégré ; ID `agents-md@builtin` avant v2.1.285), **uniquement** dans les réglages utilisateur/gérés — ignoré dans les réglages projet.
- Cas où ça ne marche pas : plugin intégré désactivé, certaines sessions avant v2.1.281 (Bedrock, télémétrie coupée), parfois la première session après mise à jour. Piège : ajouter un `CLAUDE.local.md` suffit à faire ignorer AGENTS.md.
- Différences : les hooks `InstructionsLoaded` ne se déclenchent pas pour un AGENTS.md lu via ce réglage ; `--add-dir` ne charge pas l'AGENTS.md du dossier ajouté.

**Schéma recommandé par la doc quand on a aussi du contenu propre à Claude** (et le plus sûr toutes versions confondues) :
```markdown
<!-- CLAUDE.md -->
@AGENTS.md

## Spécifique à Claude Code
- …
```
- L'import ne fait jamais lire AGENTS.md deux fois.
- Lien symbolique `ln -s AGENTS.md CLAUDE.md` possible mais déconseillé pour nous : sous Windows il exige des droits/mode développeur et Git le restitue en fichier texte d'une ligne ; les outils Edit/Write refusent d'écrire à travers un lien.
- → Pour un public non-développeur (souvent Windows) : **AGENTS.md = source unique + CLAUDE.md d'une ligne `@AGENTS.md`** (plus éventuellement des ajouts Claude).

### 5.3 Syntaxe d'import `@`
- `@chemin/vers/fichier` n'importe où dans CLAUDE.md ; chemins relatifs **au fichier qui importe** ; absolus et `@~/…` acceptés.
- Imports récursifs, **profondeur maximale : 4 sauts**.
- Ignoré dans les blocs et spans de code (`` `@README` `` reste littéral). Espaces : échapper avec `\ ` ; un chemin entre guillemets n'est pas importé.
- Import hors du dossier de travail = « externe » → boîte d'approbation une fois par projet.
- Les imports **ne réduisent pas** le coût en contexte (chargés au lancement).
- Taille : viser **< 200 lignes** par CLAUDE.md ; fichier > 4 Mio ignoré ; avertissement au démarrage si trop long.
- Les commentaires HTML de bloc `<!-- … -->` sont retirés avant injection (notes pour humains gratuites).
- CLAUDE.md racine survit à `/compact` (relu depuis le disque).

### 5.4 `.claude/rules/`
- Tous les `.md` trouvés récursivement ; sans frontmatter = chargés au lancement comme CLAUDE.md.
- **Règles ciblées** par frontmatter `paths:` (seul champ lu ; liste YAML ou chaîne séparée par virgules) :
```markdown
---
paths:
  - "src/features/**/*.{ts,tsx}"
---
# Règles des fonctionnalités
- Une fonctionnalité n'importe une autre que via son `index.ts`.
- Mettre à jour `feature.json` quand le comportement change.
```
- Chargées quand Claude lit/écrit/édite un fichier correspondant (y compris `cat`/`head` sur un fichier). Globs relatifs au dossier contenant `.claude` ; accolades supportées ; YAML invalide → la règle est chargée sans `paths` (toujours active).
- Règles utilisateur dans `~/.claude/rules/` ; liens symboliques acceptés (cible externe = approbation).
- Usage pour nous : `rules/fonctionnalites.md` (paths `src/features/**`), `rules/ecrans.md` (`src/app/**`), `rules/tests.md` (`tests/**`, `.maestro/**`), `rules/decisions.md` (`docs/decisions/**`). Ces règles sont propres à Claude : les autres agents ne les voient pas → l'essentiel reste dans AGENTS.md.

---

## 6. MADR et registre de décisions

Sources : https://adr.github.io/madr/ ; gabarit `template/adr-template-minimal.md` du dépôt adr/madr.

- **MADR 4.0.0** (2024-09-17), licence `MIT OR CC0-1.0`. Toujours la version courante affichée ce jour.
- Gabarit complet : titre ; *Context and Problem Statement* ; *Decision Drivers* (opt.) ; *Considered Options* ; *Decision Outcome* (+ *Consequences*, *Confirmation* opt.) ; *Pros and Cons of the Options* (opt.) ; *More Information* (opt.). Frontmatter optionnel : `status`, `date`, `decision-makers`, `consulted`, `informed`.
- **Gabarit minimal** : titre, contexte et problème, options envisagées, décision (« Chosen option: … because … »), conséquences (optionnel). Variantes « bare » (sans explications) fournies.
- Convention : `docs/decisions/NNNN-titre-avec-tirets.md`.

### Proposition française simplifiée
```markdown
## D-0004 — Payer avec Stripe plutôt que PayPal
- **Date** : 2026-12-02 · **État** : en vigueur <!-- en vigueur | remplacée par D-00xx | abandonnée -->
- **Concerne** : Paiement, Panier

**Le problème.** Les clientes doivent pouvoir payer par carte sans créer de compte.

**Ce qu'on a envisagé.**
1. Stripe — simple à brancher, 1,5 % + 0,25 € par paiement.
2. PayPal — connu, mais oblige à quitter l'app.

**Ce qu'on a choisi, et pourquoi.** Stripe, parce que le paiement reste dans l'app.

**Ce que ça change.** Bien : paiement en 2 clics. Moins bien : une commission par vente ; un compte Stripe à gérer.

**Pour revenir dessus.** Demander « remplace Stripe par … » ; fichiers concernés : `src/features/paiement/`.
```

**Un fichier ou plusieurs ?**
- Un fichier par décision (MADR) : meilleurs diffs, pas de conflits de fusion, liens stables — mais personne (non-dev) n'ouvre 30 fichiers.
- Fichier unique `DECISIONS.md` : lisible d'une traite, cherchable ; grossit et coûte du contexte s'il est importé.
- **Recommandation** : source = un fichier par décision `docs/decisions/NNNN-titre.md` (frontmatter `etat`, `date`, `concerne`) ; **`DECISIONS.md` à la racine = sommaire généré** (tableau : n°, titre, date, état, une phrase), plus récent en premier. Ne jamais modifier une décision passée : en créer une nouvelle qui la remplace. Ne pas importer DECISIONS.md par `@` dans CLAUDE.md (coût en contexte) : une ligne d'AGENTS.md dit de le consulter avant tout changement structurel, et le graphe relie chaque décision à ses nœuds (`decisions[]`). Pour un tout petit projet (< 15 décisions), le fichier unique suffit ; basculer ensuite.

---

## 7. Tests de bout en bout enregistrés dans des fichiers

Sources : https://playwright.dev/docs/best-practices, /docs/test-annotations, /docs/test-agents ; https://github.com/mobile-dev-inc/Maestro ; https://docs.maestro.dev (découverte/tags, CLI, React Native) ; https://docs.expo.dev/eas/workflows/examples/e2e-tests/.

### 7.1 Playwright Test (web, `@playwright/test` 1.65.2, Apache-2.0)
- Bonnes pratiques officielles : tester ce que voit l'utilisateur ; tests isolés ; localisateurs orientés utilisateur (`getByRole`, `getByLabel`, `getByText`) ; assertions « web-first » (`await expect(…).toBeVisible()`) ; ne tester que ce qu'on contrôle (simuler les tiers avec `page.route`) ; traces au premier nouvel essai en CI ; lancer à chaque commit/PR.
- Enregistrement : `npx playwright codegen <url>`.
- Étiquettes : `test('…', { tag: '@panier' }, …)` ou sur un `describe` ; filtrage `npx playwright test --grep @panier`, `--grep-invert`.
- **Playwright Test Agents** (planner / generator / healer) : `npx playwright init-agents --loop=claude` (aussi `vscode`, `codex`, `opencode`). Convention générée : `specs/*.md` (plans de test lisibles en Markdown), `tests/*.spec.ts` (un par plan), `tests/seed.spec.ts`. Les définitions d'agents doivent être régénérées à chaque mise à jour de Playwright. (La page contient une incohérence : l'exemple sous « Claude Code » montre `--loop=vscode`.)
- Convention proposée :
```
tests/e2e/
  panier.spec.ts          # une spec par fonctionnalité, describe = nom de la fonctionnalité, tag @panier
  parcours/commander.spec.ts   # parcours traversant plusieurs fonctionnalités, tag @parcours
specs/panier.md           # le scénario en français (« Quand j'ajoute…, je vois… ») = source lisible
```
  Titres de tests en français, écrits comme des phrases : ils servent de liste « ce que l'app garantit ». `feature.json.tests[]` relie la fonctionnalité à ses specs → visible dans le graphe.

### 7.2 Maestro (mobile ; CLI ≥ 2.12 d'après la doc, Apache-2.0 ; Maestro Studio gratuit mais non libre)
- Flux YAML à plat ; Android (émulateur/appareil), iOS (**simulateur seulement**), Web ; React Native/Expo pris en charge. Prérequis **Java 17+**. Installation : `curl -fsSL "https://get.maestro.mobile.dev" | bash` (Windows via WSL).
```yaml
# .maestro/panier.yaml
appId: com.exemple.paniers
tags:
  - panier
---
- launchApp
- tapOn:
    id: "ajouter-au-panier"     # = testID du composant React Native
- assertVisible: "1 article"
```
- `maestro test .maestro/` n'exécute que les flux **du premier niveau** ; pour les sous-dossiers, `config.yaml` avec `flows: ["*", "parcours/**"]`. Tags : `--include-tags=panier`, `--exclude-tags` ; `includeTags` possibles dans `config.yaml`. Sous-flux réutilisables via `runFlow`. Rapports : `--format JUNIT|HTML`. `maestro record` pour une vidéo. `maestro mcp` : serveur MCP intégré (Claude Code peut piloter l'appareil et écrire les flux).
- Expo : dossier `.maestro/` à la racine ; préférer `testID` + `id:` au texte visible ; **Expo Go** : `launchApp` ne marche pas, utiliser `openLink: exp://127.0.0.1:19000` ; builds EAS/standalone : `launchApp` avec l'identifiant de l'app. EAS Workflows : profil `e2e-test` (`ios.simulator: true`, `android.buildType: apk`, `withoutCredentials`), job `maestro` avec `flow_path`.

### 7.3 Relancer la suite à chaque changement
- Scripts npm uniques : `verifier` = typecheck + lint + `depcruise` + tests unitaires (rapide, à chaque fin de tour de l'agent via hook `Stop`) ; `verifier:complet` = + `playwright test` (+ `maestro test` si émulateur disponible), avant chaque « point de sauvegarde »/commit et en CI.
- Sélection ciblée : `depcruise --affected` → fonctionnalités touchées → `playwright test --grep "@panier|@parcours"` ; toujours tout relancer avant publication.
- Règle d'or à écrire dans AGENTS.md : **un test enregistré ne se modifie ni ne se supprime pour « faire passer »** sans le dire à l'utilisateur en clair (« ce comportement garanti va changer : … ») ; un changement de comportement voulu = spec Markdown mise à jour d'abord.
- Limites : Maestro exige émulateur/simulateur + Java (lourd pour un non-dev ; iOS = macOS). Repli pragmatique pour Expo : tester la **version web** (`expo start --web`) avec Playwright en local, et garder Maestro pour EAS Workflows/CI.

---

## 8. Mermaid pour les parcours utilisateur

Sources : https://mermaid.js.org/syntax/userJourney.html, https://mermaid.js.org/config/usage.html, https://github.com/mermaid-js/mermaid-cli.

- **`flowchart LR`/`TD`** : le plus lisible pour un non-développeur (boîtes = écrans/actions, losanges = choix, flèches étiquetées par un verbe). Gère les embranchements. Rester sous ~10–12 boîtes, phrases courtes, `subgraph` pour regrouper par étape. **Premier choix.**
- **`journey`** : sections + tâches `Nom: <note 1–5>: <acteurs>`. Sert à montrer le ressenti par étape ; **pas de flèches ni d'embranchement**, la note est subjective (invention de l'IA) → usage marginal.
- **`sequenceDiagram`** : utile pour « qui parle à qui, dans quel ordre » (cliente → app → Stripe). Lisible si ≤ 4 participants nommés en clair (« L'app », « Stripe ») ; à réserver au niveau « comment c'est construit ».
- À éviter pour ce public : class, ER, state, C4 (expérimental dans Mermaid).
- Accessibilité : `accTitle` / `accDescr` dans chaque diagramme (repris comme titre/alt par mermaid-cli).

**Rendu hors ligne**
- GitHub/GitLab et l'aperçu Markdown de VS Code récent rendent Mermaid ; un `.md` ouvert ailleurs ne montre que le code.
- `mermaid.min.js` 12.4.1 pèse **5,8 Mo** (1,66 Mo gzip) [testé] : trop lourd à inliner dans notre HTML. Une variante « tiny » (IIFE, `<script>` simple, sans chargement paresseux) est mentionnée dans la doc ; taille et diagrammes couverts non vérifiés.
- `@mermaid-js/mermaid-cli` (`mmdc -i x.mmd -o x.svg`, ou transformation d'un Markdown entier : blocs remplacés par des SVG) fonctionne mais embarque Puppeteer/Chromium → lourd et fragile sur un poste de non-développeur.
- **Recommandation** : Mermaid `flowchart` uniquement dans les `.md` (lisible brut, rendu sur GitHub) ; dans `COMPRENDRE.html`, dessiner les parcours avec notre propre moteur à partir de `graphe.json.parcours[]` (aucune dépendance Mermaid). `securityLevel` par défaut = `strict`.

---

## 9. Recommandations

1. **Un seul analyseur : dependency-cruiser 18.9** pour les règles de frontières *et* les données du graphe. Config `.dependency-cruiser.cjs` du §1.6 (testée). Épingler `typescript@^6` (ou ≥ 7.1 stable) et **échouer si 0 module analysé**.
2. **Structure imposée par le gabarit du plugin** : `src/app/` (écrans = routes), `src/features/<nom>/{index.ts, feature.json, …}`, `src/shared/`, `src/data/`. Les conventions de dossiers sont la clé de la correspondance automatique ; les vérifier par script.
3. **Graphe = JSON maison + un HTML autonome**, pas LikeC4 (ni Graphify/DeepWiki). Structure issue du code uniquement ; textes rédigés par Claude dans `feature.json` ; champ `provenance` et empreinte « à relire » pour ne jamais afficher une explication périmée sans le dire.
4. **Rendu** : premier choix = **SVG maison en colonnes par type** (positions calculées, déterministe, accessible, zéro dépendance — dans l'esprit du gabarit `code-map`). Si l'on veut zoom/glisser/nœuds composés sans les coder : **cytoscape.min.js (443 ko, MIT) + cytoscape-dagre (46 ko, MIT)** vendorisés et inlinés avec leurs avis de licence. Écarter elkjs (EPL/GPL, 1,6 Mo), vis-network, sigma, d3-force, Mermaid pour le graphe principal.
5. **Toujours une vue liste HTML** équivalente au graphe (accessibilité, impression, recherche).
6. **Deux niveaux** (« Ce que fait l'app » / « Comment c'est construit », calqués sur contexte/conteneurs C4) × **trois niveaux de lecture** (simple / détaillé / technique). Un verbe sur chaque flèche. Viser 15–25 nœuds par vue.
7. **Reprendre de `code-map`** la boucle clic → commentaire → demande prête à coller dans Claude.
8. **Instructions partagées** : `AGENTS.md` source unique + `CLAUDE.md` contenant `@AGENTS.md` (pas de lien symbolique) + `.claude/rules/*.md` ciblées par `paths:`. AGENTS.md < 200 lignes.
9. **Décisions** : `docs/decisions/NNNN-*.md` au format français simplifié (§6) + `DECISIONS.md` sommaire généré ; identifiants `D-NNNN` référencés depuis `feature.json` et le graphe.
10. **Tests** : Playwright, une spec par fonctionnalité taguée `@<fonctionnalité>` + plans Markdown en français ; Maestro `.maestro/*.yaml` avec `testID` pour le mobile, surtout en CI/EAS ; scripts `verifier` / `verifier:complet` ; interdiction de modifier un test pour le faire passer sans l'annoncer.
11. **Parcours** : `flowchart LR` dans les `.md` ; rendu maison dans le HTML.

## 10. Introuvable / incertain

- **dependency-cruiser sur gros projets Next.js/Expo** : aucune mesure de vitesse faite ; seulement un mini-projet (8 modules, 0,8 s). Aucune doc officielle spécifique à Next.js ou React Native trouvée (FAQ muette sur ces sujets) ; les extensions de plateforme fonctionnent via `enhancedResolveOptions.extensions` (testé), `conditionNames: react-native` non vérifié sur un vrai paquet.
- **`depcruise --init`** : options non interactives (type « oneshot ») non documentées sur la page CLI lue ; non testé.
- **eslint-plugin-boundaries** : l'exemple « uniquement via index.ts » avec `fileInternalPath` est reconstruit à partir de la page de la règle `dependencies`, **non testé** ; besoin exact d'un resolver TypeScript pour les alias non confirmé.
- **Sheriff** : syntaxe de `sheriff.config.ts`, mode sans barrel, format de l'export de graphe, nom de paquet canonique (`@softarc/sheriff-core` 0.20.1 sur npm vs `@sheriff-arch/*` cité par le README) — pages de doc en 404, non confirmé.
- **LikeC4 `--output-single-file`** : fichier produit et inspecté, mais **non ouvert dans un navigateur** ; fonctionnement en `file://` hors ligne non confirmé (références CDN résiduelles pour polices et Mermaid).
- **deepwiki-open** : détails du pipeline (embeddings, RAG, DeepResearch, formats d'export, date du dernier commit) non confirmés — le README actuel est très court.
- **DeepWiki** : fonctionnement interne non publié ; outils exacts du serveur MCP non listés sur la page lue.
- **Graphify** : numéro de version « produit » ambigu (branche `v8`, paquet PyPI `graphifyy` 0.9.x, `pyproject.toml` 0.9.125) ; nombreux forks homonymes ; le chiffre de 156k étoiles vient de la page GitHub telle que lue aujourd'hui, non recoupé ; étiquette `AMBIGUOUS` citée par certains forks mais absente du README actuel.
- **Accessibilité de Cytoscape.js** : aucune déclaration officielle trouvée (ni support ARIA, ni clavier) ; conclusion « canvas non accessible » tirée du principe général, pas d'un test avec lecteur d'écran.
- **cytoscape-fcose / expand-collapse** : non republiés depuis 2023/2024 ; compatibilité avec cytoscape 3.35 non testée.
- **Mermaid « tiny »** : taille et diagrammes pris en charge non vérifiés ; rendu Mermaid natif dans l'aperçu Markdown des éditeurs : non vérifié ce jour.
- **Maestro** : numéro exact de la dernière version CLI non relevé (la doc mentionne une option exigeant ≥ 2.12.0) ; exécution des flux Web et `executionOrder` non étudiés ; rien n'a été exécuté localement.
- **Playwright Test Agents** : version d'introduction non indiquée ; emplacement exact des définitions pour `--loop=claude` non confirmé (la page cite `.github/`).
- **AGENTS.md** : le site agents.md ne liste pas Claude Code, alors que la doc Claude Code décrit une prise en charge native (≥ v2.1.277) — c'est la doc Claude Code qui fait foi ; la version de Claude Code installée chez l'utilisateur final reste à vérifier au démarrage du plugin (`claude --version`).
