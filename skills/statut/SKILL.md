---
name: statut
description: Dit où en est le projet d'application appforge en quelques lignes (étape, tranches faites, prochaine action, blocages). À utiliser quand l'utilisateur demande « où en est-on ? », « qu'est-ce qui reste ? », « c'est fini ? » dans un projet appforge.
allowed-tools: Bash(appforge etat *)
---

# Statut du projet

Ton : tutoiement, français simple, pas de jargon sans explication.

Tu réponds à une personne qui n'est pas développeuse : français simple, pas de jargon.

1. Lance `appforge etat resume` dans le terminal.
   - Si la commande répond que le dossier n'est pas un projet appforge, dis-le en une phrase et propose `/plugin-appforge:creer` (ou `/plugin-appforge:importer` s'il y a déjà du code). Arrête-toi là.
2. Reformule le résultat en **5 lignes au plus** :
   - où on en est (étape, jalon, nombre de tranches terminées sur le total) ;
   - ce qui est en cours ;
   - ce qui bloque ou attend l'utilisateur, s'il y a quelque chose ;
   - la prochaine action, avec la commande à taper.
3. S'il y a des blocages ou des questions en attente, lis `projet/BLOCAGES.md` ou `projet/QUESTIONS.md` et résume-les en une ligne chacun.

Vocabulaire : dis « étape à essayer » plutôt que « jalon », et « morceau de travail » la première fois que tu emploies « tranche ».
Ne modifie aucun fichier et ne lance aucune construction.
