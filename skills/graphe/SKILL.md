---
name: graphe
description: Produit ou met à jour la carte de l'application appforge (docs/comprendre/graphe.html) et les documents d'explication en langage simple.
disable-model-invocation: true
allowed-tools: Bash(appforge *), Bash(git add *), Bash(git commit *), Read, Agent
---

# Carte et explications de l'application

Ton : tutoiement, français simple, pas de jargon sans explication.

But : que la personne comprenne sa propre application sans lire le code. La carte est produite **à partir du code** (elle ne peut pas montrer une boîte qui n'existe pas) ; seuls les textes sont rédigés.

Une commande à la fois, français simple.

1. `appforge etat resume`. S'il n'y a pas encore de code (étape interview, maquette ou plan), dis que la carte existera après la première tranche construite, et arrête-toi.
2. `appforge graphe`.
   - « dependency-cruiser n'est pas installé » ou « Aucun fichier analysé » : explique simplement (un outil de contrôle manque ou une version ne convient pas), donne la correction indiquée par le message, et arrête-toi. Ne produis jamais une carte à la main.
3. Si le résultat signale des textes à (ré)écrire, ou si les documents de `docs/comprendre/` manquent ou datent d'avant la dernière étape : lance l'agent `plugin-appforge:redacteur` au premier plan (modèle : celui que donne `appforge routeur --role redacteur`, aucun s'il vaut `null`), avec pour consigne « mets à jour les textes signalés et les six documents ». Sinon, passe à la suite.
4. `appforge graphe` une dernière fois, puis `git add docs/comprendre src/features` et `git commit -m "Carte et explications à jour"`.
5. Dis à la personne, en quatre lignes :
   - où est la carte : `docs/comprendre/graphe.html`, à ouvrir par double-clic (elle marche sans internet) ;
   - comment la lire : les colonnes (ce que l'on voit, ce que l'on peut faire, ce qui est enregistré), un clic sur une boîte pour l'explication et « où modifier quoi » ;
   - le bouton « Je veux changer quelque chose ici », qui prépare la demande à coller ici ;
   - les documents à lire en premier : `comment-marche-mon-app.md`, puis `lancer-l-app.md`.
