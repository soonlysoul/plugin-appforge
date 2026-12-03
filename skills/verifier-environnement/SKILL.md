---
name: verifier-environnement
description: Vérifie que l'ordinateur a tout ce qu'il faut pour créer une application avec appforge (Node, git, bac à sable, navigateur de test, outils mobiles) et dit quoi installer.
disable-model-invocation: true
allowed-tools: Bash(appforge verifier-env *), Bash(appforge verifier-env)
argument-hint: "[--mobile]"
---

# Vérifier l'ordinateur

Ton : tutoiement, français simple, pas de jargon sans explication.

Tu parles à une personne qui n'est pas développeuse. Français simple.

1. Lance `appforge verifier-env $ARGUMENTS` (ajoute `--mobile` si le projet est une application mobile : `projet/etat.json` contient `"stack": "expo"`).
   Le contrôle ne modifie rien et n'installe rien.
2. Présente le résultat en trois groupes, sans recopier les lignes techniques :
   - **Ce qui est prêt** : une ligne.
   - **Ce qu'il faut installer avant de continuer** (lignes `[MANQUE]`) : pour chaque élément, à quoi il sert en une phrase, et la commande exacte à copier dans un bloc de code.
   - **Ce qui est conseillé ou optionnel** (`[CONSEILLÉ]`, `[OPTIONNEL]`, `[ATTENTION]`) : à quoi ça sert, ce qui se passe si on s'en passe, la commande.
3. Explique le bac à sable en une phrase si `bubblewrap` ou `socat` manque : « C'est ce qui empêche Claude de toucher à autre chose que le dossier de ton application. Sans lui, tout fonctionne, mais je te demanderai plus souvent ta permission. »

## Règles

- **N'installe rien toi-même.** Tu donnes les commandes ; l'utilisateur les lance (dans un autre terminal, ou ici en tapant `!` devant la commande).
- Une commande par bloc de code, sans texte autour, pour qu'elle soit facile à copier.
- Si tout l'indispensable est là, termine par la prochaine action : `/plugin-appforge:creer`, ou `/plugin-appforge:reprendre` si un projet existe déjà.
