---
name: pilote
description: Pilote automatique appforge - construit l'application en arrière-plan, même sans personne devant l'écran, attend et reprend tout seul après une limite d'usage, et prévient (Telegram en option) à chaque étape. Commandes demarrer, arreter, journal, telegram.
disable-model-invocation: true
argument-hint: "demarrer | arreter | journal | telegram"
allowed-tools: Bash(appforge *), Read
---

# Pilote automatique

Ton : tutoiement, français simple, pas de jargon sans explication.

Demande reçue : `$ARGUMENTS` (vide → `appforge pilote etat`, puis propose les quatre commandes en une ligne chacune).

Français simple. Une commande à la fois.

## demarrer

1. `appforge etat resume`. Plan non verrouillé → `/plugin-appforge:planifier`. Étape à essayer en attente → `/plugin-appforge:construire` (c'est elle qui recueille le verdict). Arrête-toi dans ces deux cas.
2. `appforge reglages verifier`. Si les autorisations du projet ne sont pas en place, dis-le : sans elles le pilote sera refusé à chaque commande. Propose `/plugin-appforge:planifier` (étape des autorisations) et arrête-toi.
3. `appforge pilote demarrer`.
4. Explique en cinq lignes au plus :
   - la construction continue en arrière-plan, **tant que l'ordinateur reste allumé et non en veille** ; cette fenêtre peut être fermée ;
   - elle s'arrête d'elle-même à la prochaine étape à essayer, si quelque chose bloque, ou à la fin ; à son retour, il suffit d'ouvrir Claude dans le dossier (avec `./atelier`) : si elle a accepté le changement de conversation automatique, l'étape à essayer lui est présentée tout de suite, sans commande à taper ;
   - si la limite d'usage de l'abonnement est atteinte, le pilote attend l'heure de retour et reprend seul ; il n'utilise jamais de crédits payants ;
   - pour suivre : `/plugin-appforge:pilote journal` ou `/plugin-appforge:statut` ; pour arrêter : `/plugin-appforge:pilote arreter`.

## arreter

`appforge pilote arreter`. Dis que l'arrêt se fait à la fin du morceau en cours, sans rien perdre. Si la personne veut couper immédiatement : `appforge pilote arreter --tout-de-suite`.

## journal

`appforge pilote etat`, puis `appforge pilote journal`. Résume en langage simple : ce qui a été construit, ce qui est en cours, les attentes dues à une limite, la raison du dernier arrêt. Ne recopie pas le journal brut.

## telegram

Sert à recevoir un message sur son téléphone à chaque morceau terminé, à chaque attente et à chaque arrêt.

1. `appforge telegram etat`. Déjà configuré → propose `appforge telegram tester` et arrête-toi.
2. Sinon, guide pas à pas. **La clé ne doit jamais être collée dans cette conversation** : la personne l'écrit elle-même dans un fichier.
   - Dans Telegram, ouvrir une discussion avec **@BotFather**, envoyer `/newbot`, choisir un nom : BotFather donne une clé (une longue suite de lettres et de chiffres).
   - Envoyer un message quelconque à son nouveau bot, puis ouvrir une discussion avec **@userinfobot** pour connaître son numéro d'identifiant.
   - Créer le fichier `~/.config/appforge/telegram.env` avec deux lignes : `TELEGRAM_BOT_TOKEN=la clé` et `TELEGRAM_CHAT_ID=le numéro`. Donne les commandes exactes à taper dans un terminal à part selon son système, par exemple :
     ```bash
     mkdir -p ~/.config/appforge
     ```
     ```bash
     nano ~/.config/appforge/telegram.env
     ```
3. Quand elle dit que c'est fait : `appforge telegram tester`. En cas d'échec, lis la raison affichée et aide à corriger, toujours sans demander la clé.

Les messages envoyés sont courts et ne contiennent ni code ni secret.
