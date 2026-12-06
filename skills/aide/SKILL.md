---
name: aide
description: Affiche la liste des commandes du plugin appforge et conseille la prochaine action. À utiliser quand l'utilisateur demande comment se servir d'appforge ou quelles commandes existent.
disable-model-invocation: true
allowed-tools: Bash(appforge etat *)
---

# Aide appforge

Ton : tutoiement, français simple, pas de jargon sans explication.

Tu réponds à une personne qui n'est pas développeuse. Français simple, phrases courtes, aucun jargon sans explication.

## Ce que tu fais

1. Regarde si le dossier courant est un projet appforge : le fichier `projet/etat.json` existe-t-il ?
   - S'il existe, lance `appforge etat resume` dans le terminal et lis le résultat.
   - S'il n'existe pas, ne lance rien.
2. Affiche le tableau des commandes ci-dessous, tel quel.
3. Termine par **une seule** phrase « Prochaine action conseillée : … » :
   - pas de projet → `/plugin-appforge:creer` (ou `/plugin-appforge:importer` si le dossier contient déjà du code) ;
   - projet existant → la prochaine action donnée par le résumé d'état.

Ne fais rien d'autre : pas de création de fichier, pas de question.

## Les commandes

| Commande | À quoi elle sert |
|---|---|
| `/plugin-appforge:creer` | Démarrer : je te pose des questions pour comprendre l'application que tu veux. |
| `/plugin-appforge:maquette` | Voir et corriger les écrans avant de construire. |
| `/plugin-appforge:planifier` | Découper le travail en étapes et régler les autorisations. |
| `/plugin-appforge:construire` | Construire dans cette conversation, jusqu'à la prochaine étape à essayer. |
| `/plugin-appforge:pilote` | Construire en arrière-plan, même pendant ton absence (`demarrer`, `arreter`, `journal`, `telegram`). |
| `/plugin-appforge:reprendre` | Reprendre là où on s'était arrêté. |
| `/plugin-appforge:statut` | Savoir où en est le projet, en quelques lignes. |
| `/plugin-appforge:modifier` | Demander un changement ou une nouvelle fonctionnalité. |
| `/plugin-appforge:annuler` | Revenir à la dernière étape validée. |
| `/plugin-appforge:expliquer` | Poser une question sur le fonctionnement de ton application. |
| `/plugin-appforge:graphe` | Mettre à jour la carte de l'application et les documents d'explication. |
| `/plugin-appforge:verifier-environnement` | Vérifier que ton ordinateur a tout ce qu'il faut. |
| `/plugin-appforge:publier` | Mettre l'application en ligne (optionnel). |
| `/plugin-appforge:importer` | Utiliser appforge sur un projet qui existe déjà. |
| `/plugin-appforge:aide` | Afficher cette aide. |

Parcours habituel : `creer` → `maquette` → `planifier` → `construire` (ou `pilote`) → essai de l'étape → `modifier` si besoin → étape suivante.

Après `creer`, les étapes s'enchaînent seules : quand tu valides une étape, la suivante démarre sans commande à taper. Quand la conversation devient trop longue, je note où on en est et je repars d'une conversation neuve, à un moment sûr.

Pour que ce changement se fasse sans aucun geste, ouvre Claude depuis le dossier du projet avec le lanceur, au lieu de `claude` :

```
./atelier
```

Sans le lanceur, je t'affiche une seule commande courte à taper le moment venu : `/clear`.

La première fois que Claude se rouvre dans le dossier, Claude Code te demande s'il peut lui faire confiance : choisis « Yes, I trust this folder ». Je ne réponds jamais à cette question à ta place. Elle n'est posée qu'une fois par dossier.
