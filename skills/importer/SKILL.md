---
name: importer
description: Adopte un projet d'application existant (code déjà écrit, avec ou sans Claude) dans appforge - l'analyse, écrit les documents de projet à partir de ce qui existe vraiment, et prépare la suite sans rien casser.
disable-model-invocation: true
allowed-tools: Bash(appforge *), Bash(git status*), Bash(git log *), Bash(git init*), Bash(git add *), Bash(git commit *), Bash(ls *), Read, Glob, Grep, Write, Edit, Agent
---

# Importer un projet existant

Ton : tutoiement, français simple, pas de jargon sans explication.

But : pouvoir continuer une application existante avec les mêmes garanties qu'un projet né dans appforge (plan, tranches prouvées, explications), **sans modifier son code pendant l'import**.

Français simple, une commande à la fois. Les fichiers s'écrivent avec l'outil d'écriture, pas par une commande du terminal. Les modèles se copient avec `appforge etat modele <nom>` (liste : `appforge etat modeles`) puis se lisent dans le projet ; les fiches avec `appforge doc <nom>` : rien ne se lit directement dans le dossier du plugin. Tu n'installes rien et tu ne lances pas l'application sans le dire.

## 1. Regarder avant de toucher

1. `appforge etat resume`. Si c'est déjà un projet appforge : dis-le, propose `/plugin-appforge:reprendre`. Arrête-toi.
2. `git status --short`. Pas de git : explique en une phrase à quoi il sert (pouvoir revenir en arrière) et propose `git init` puis un premier enregistrement. Des fichiers non enregistrés : propose de les enregistrer d'abord, pour que l'import soit séparé du reste.
3. Lance l'agent `plugin-appforge:analyste` au premier plan : « Décris ce projet : type (web, mobile), outils (framework, base de données, services extérieurs et paquets principaux), écrans ou adresses, fonctionnalités réellement présentes (avec les fichiers), façon de lancer et de tester (scripts), présence de tests, secrets attendus (noms des variables seulement, jamais les valeurs), signes d'inachevé (TODO, écrans vides, erreurs de construction connues). »
4. Demande à la personne, en trois questions au plus : à quoi sert l'application et pour qui ; ce qui marche et ce qui ne marche pas selon elle ; ce qu'elle veut en faire maintenant.

## 2. Dire franchement ce qui est possible

- **Projet proche d'une stack appforge** (Next.js ou Expo, code dans `src/`) : import complet.
- **Autre technologie** : import possible en mode « accompagné » — documents, plan et tranches fonctionnent ; les contrôles propres aux stacks appforge (architecture par fonctionnalité, tokens de design) ne s'appliquent pas tels quels. Dis-le clairement, note-le dans `projet/QUESTIONS.md`.
- **Projet très abîmé** (ne démarre pas, pas de structure) : dis-le sans détour et compare honnêtement « réparer » et « repartir de zéro avec `/plugin-appforge:creer` en reprenant les idées ».

## 3. Écrire les documents à partir du réel

`appforge etat init --nom "<nom>"`, puis :

1. `appforge etat ecrire type <web|mobile>` et `appforge etat ecrire stack <nextjs-sqlite|expo|autre>`, `appforge etat ecrire importe true`.
2. `projet/BRIEF.md` : d'après les réponses de la personne.
3. `projet/PRD.md` : les écrans existants (tableau) et une exigence `E-NN` par fonctionnalité **constatée dans le code**, chacune avec son « vérifiable quand ». Ce que la personne veut ajouter devient des exigences séparées. Ce qui est cassé est écrit comme tel. `appforge plan exigences` doit passer.
4. `projet/decisions/` : une fiche par choix déjà fait et visible dans le code (framework, base de données, hébergement), marquée « constatée à l'import », puis `appforge plan decisions`.
5. `projet/DESIGN.md` et `projet/maquette/tokens.css` : relève les couleurs, polices et espacements **réellement utilisés** ; ne redessine rien. Pas de maquette à refaire : les écrans existants en tiennent lieu (`appforge etat ecrire maquette.validee true`, avec une ligne d'explication dans `projet/QUESTIONS.md`).
6. `AGENTS.md`, `CLAUDE.md`, `projet/CONVENTIONS.md` (`appforge etat modele …`) : commandes réelles du projet, règles observées dans le code, pièges repérés. Si un `AGENTS.md` ou `CLAUDE.md` existe déjà, garde son contenu et ajoute la partie appforge à la fin.
7. `.gitignore` et `.env.example` : complète sans retirer de lignes. Ne lis jamais `.env`.

## 4. Préparer la suite

1. Écris le plan (`appforge doc decoupage`) : la **première tranche est de type `socle`** et consiste à mettre le projet en état d'être vérifié — une commande de preuve qui passe (`npm run verifier` ou l'équivalent), au moins un parcours enregistré sur l'écran principal, les contrôles applicables. Viennent ensuite les réparations, puis les nouveautés demandées.
2. `appforge taches verifier`, `appforge coherence`, `appforge plan index`.
3. `appforge etat etape plan`, `git add -A`, `git commit -m "Import dans appforge"`.
4. Présente en cinq lignes : ce que tu as compris de l'application, ce qui marche, ce qui est fragile, ce que tu proposes de faire en premier. Puis renvoie vers `/plugin-appforge:planifier` pour valider le plan, régler les autorisations et verrouiller.

Pendant tout l'import, le code de l'application n'est pas modifié : seuls des documents et des fichiers de configuration appforge sont ajoutés.
