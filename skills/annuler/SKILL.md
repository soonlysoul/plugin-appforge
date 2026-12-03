---
name: annuler
description: Revient à la dernière étape validée d'un projet appforge, après avoir montré précisément ce qui sera défait et obtenu l'accord.
disable-model-invocation: true
argument-hint: "[numéro de l'étape, la dernière validée par défaut]"
allowed-tools: Bash(appforge annuler *), Bash(appforge etat *), Bash(appforge taches *), Bash(appforge pilote etat)
---

# Revenir en arrière

Ton : tutoiement, français simple, pas de jargon sans explication.

Français simple. Une commande à la fois. Rien n'est défait sans un « oui » explicite.

1. `appforge pilote etat`. Pilote en marche → il faut l'arrêter d'abord (`/plugin-appforge:pilote arreter`). Arrête-toi.
2. `appforge annuler apercu` (ajoute `--vers N` si la personne a nommé une étape : `$ARGUMENTS`).
   - « Aucune étape n'a encore été validée » : explique qu'il n'y a pas encore de point de retour. Si la personne veut seulement abandonner le morceau en cours : `appforge taches annuler-travail T-NN` met ce travail de côté. Arrête-toi.
   - « rien à annuler » : dis-le. Arrête-toi.
3. Reformule l'aperçu sans jargon :
   - à quel moment on revient (l'étape, sa date) ;
   - ce qui disparaîtra de l'application (les morceaux construits depuis, par leur titre) ;
   - ce qui ne bouge pas : les données déjà saisies dans l'application ;
   - que rien n'est détruit pour de bon : l'état actuel est gardé de côté et peut être retrouvé.
4. Demande : « Je reviens à cette étape ? (oui / non) ». Sans « oui » clair, ne fais rien.
5. Sur « oui » : `appforge annuler appliquer` (avec le même `--vers N`).
6. `appforge etat resume`, puis dis en trois lignes où on en est et la suite possible : `/plugin-appforge:construire` pour reconstruire ce qui était prévu, `/plugin-appforge:modifier` pour demander autre chose.

Si la personne regrette l'annulation : l'étiquette de secours affichée par la commande permet de revenir à l'état d'avant ; dis-le et propose de le faire avec elle.
