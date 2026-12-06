---
name: reprendre
description: Reprend un projet appforge après une interruption (limite d'usage, fenêtre fermée, ordinateur éteint, erreur) - dit où on en est, remet en ordre ce qui était en cours, et relance l'étape qui convient. À utiliser quand l'utilisateur revient sur un projet appforge et dit « on reprend », « continue », « où en était-on ? ».
allowed-tools: Bash(appforge *), Bash(git status*), Bash(git log *), Bash(git stash list*), Read
---

# Reprendre après une interruption

Ton : tutoiement, français simple, pas de jargon sans explication.

Rien n'est gardé en mémoire d'une conversation à l'autre : tout l'état est dans le dossier `projet/`. Français simple, une commande à la fois.

## 1. Constater

1. `appforge etat resume` — étape, tranches, prochaine action, dernier arrêt sur erreur, pilote.
   - **Le résumé dit « Passation en attente »** : ce n'est pas une coupure, c'est un changement de conversation prévu, écrit par la conversation précédente à un point sûr. Lance `appforge passation reprendre` et suis la procédure affichée. Ne fais pas le reste de cette page.
2. `appforge pilote etat` — le pilote automatique tourne-t-il encore ? S'il tourne, **ne construis rien en parallèle** : dis où il en est, propose `/plugin-appforge:pilote journal` ou `/plugin-appforge:pilote arreter`, et arrête-toi.
3. `appforge taches integrite` (si un plan existe), puis `git status --short`.

## 2. Remettre en ordre

- **Limite d'usage** signalée dans le résumé : dis simplement quand elle est levée. Si l'heure n'est pas passée, propose `/plugin-appforge:pilote demarrer`, qui attendra tout seul.
- **Tranche restée « en cours »** : c'est normal après une coupure. Elle sera reprise là où elle en était, sans compter un essai de plus. Ne la remets pas à zéro.
- **Fichiers modifiés non enregistrés** (`git status`) alors qu'aucune tranche n'est en cours : ne les supprime pas. Dis-le et demande quoi en faire.
- **Plan modifié à la main** : dis-le sans jargon ; la construction refusera de continuer. Propose `/plugin-appforge:modifier` pour changer le plan proprement.
- **Boucle de construction restée active** d'une ancienne conversation : `appforge etat boucle arreter --raison "reprise"`.

## 3. Dire où on en est, puis relancer

En cinq lignes au plus : ce qui est fait, ce qui était en cours, ce qui attend la personne (blocages, questions de `projet/QUESTIONS.md` « Renvoyé sans trancher »), et la suite.

La suite dépend de l'étape :

| Étape | Commande à proposer |
|---|---|
| interview | `/plugin-appforge:creer` (reprend à la question suivante) |
| maquette | `/plugin-appforge:maquette` |
| plan | `/plugin-appforge:planifier` |
| construction | `/plugin-appforge:construire` (dans cette conversation) ou `/plugin-appforge:pilote demarrer` (en arrière-plan) |
| étape à essayer | `/plugin-appforge:construire` (rappelle comment essayer, puis recueille le verdict) |
| terminé | `/plugin-appforge:modifier`, `/plugin-appforge:publier`, `/plugin-appforge:expliquer` |

Ne lance pas la suite toi-même : propose-la et laisse la personne choisir. (Après une coupure, on ne sait pas ce que la personne veut ; seule une passation en attente, cas traité à l'étape 1, reprend sans elle.)
