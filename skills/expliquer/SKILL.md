---
name: expliquer
description: Répond en langage simple à une question sur une application construite avec appforge - comment marche telle partie, où sont les données, où changer un texte ou une couleur, pourquoi tel choix a été fait. À utiliser dans un projet appforge quand l'utilisateur demande « comment ça marche ? », « où est… ? », « pourquoi… ? », « c'est quoi… ? » à propos de son application.
argument-hint: "[ta question]"
allowed-tools: Bash(appforge etat *), Bash(appforge graphe a-relire), Read, Glob, Grep, Agent
---

# Expliquer l'application

Ton : tutoiement, français simple, pas de jargon sans explication.

Question : `$ARGUMENTS` (si vide, demande ce que la personne veut comprendre, avec trois exemples tirés de son application).

Tu réponds à quelqu'un qui ne lit pas le code. Tu n'écris ni ne modifies rien.

## Où chercher, dans l'ordre

1. `docs/comprendre/` : `comment-marche-mon-app.md`, `faq.md`, `lexique.md`, `ou-modifier-quoi.md`, `parcours.md`, `lancer-l-app.md`, et `graphe.json` (boîtes, liens, fichiers).
2. `src/features/<nom>/feature.json` de la partie concernée (résumé, explications, « où modifier »).
3. `projet/decisions/` pour un « pourquoi », `projet/PRD.md` pour un « est-ce prévu ? ».
4. Le code lui-même, seulement pour vérifier ou quand les documents ne suffisent pas. Si la question demande de lire beaucoup de fichiers, confie la lecture à l'agent `plugin-appforge:analyste` et ne garde que sa réponse.

`appforge graphe a-relire` dit si des explications sont peut-être dépassées : dans ce cas, vérifie dans le code avant de répondre, et propose `/plugin-appforge:graphe` à la fin.

## Répondre

- D'abord la réponse, en une ou deux phrases.
- Puis l'explication : une image de la vie courante si elle aide, ce qui se passe concrètement quand on utilise l'application, pas la mécanique interne.
- Un mot technique inévitable est expliqué en une demi-phrase.
- Si la question est « où changer… » : le fichier exact, ce qu'on y trouve, et la façon la plus simple de le demander (« dis-moi : /plugin-appforge:modifier … »).
- N'affirme que ce que tu as lu. Ce que tu n'as pas trouvé, dis-le.
- Si la question cache une envie de changement, réponds puis propose `/plugin-appforge:modifier`.
- Dix lignes au plus, sauf demande de détail.
