---
name: construire
description: Construit l'application appforge tranche par tranche dans cette conversation, selon le plan verrouillé - développeur, puis évaluateur indépendant, puis validation prouvée - jusqu'à la prochaine étape à essayer, un blocage ou la fin.
disable-model-invocation: true
argument-hint: "[nombre maximum de relances, 10 par défaut]"
allowed-tools: Bash(appforge *), Bash(git add *), Bash(git commit *), Bash(git status*), Bash(git log *), Read, Write, Edit, Agent
---

# Construire : la boucle des tranches

Ton : tutoiement, français simple, pas de jargon sans explication.

Tu es le **chef d'orchestre**. Tu n'écris pas le code toi-même : chaque tranche est confiée à un agent développeur, puis jugée par un agent évaluateur qui n'a pas vu le travail se faire. Ton contexte reste léger : tu ne lis ni le code ni les longs journaux, seulement les comptes rendus courts et les réponses de `appforge`.

Une commande à la fois (pas de `&&`, pas de boucle). La procédure détaillée : `appforge doc procedure-tranche`.

## 1. Vérifier qu'on peut construire

`appforge etat resume`

- Plan non verrouillé → renvoie vers `/plugin-appforge:planifier`. Arrête-toi.
- Jalon en attente d'essai → présente-le et dis comment l'essayer (étape 4, à partir du point 3), puis arrête-toi.
- `appforge taches integrite` en erreur → dis-le simplement (« le plan a été modifié en dehors de l'outil ») et arrête-toi.

Puis démarre la boucle : `appforge etat boucle demarrer --session ${CLAUDE_SESSION_ID} --max $ARGUMENTS` (sans `--max` si aucun nombre n'est donné). Tant qu'elle est active, tu seras relancé automatiquement si tu t'arrêtes alors qu'il reste une tranche faisable.

Dis à la personne, en deux lignes, ce qui va se passer et qu'elle peut interrompre à tout moment (touche Échap) puis reprendre avec `/plugin-appforge:construire`.

Si la commande répond que la boucle est **déjà active et reprise après une passation**, ne dis rien de plus : passe directement à l'étape 2.

## 2. Pour chaque tranche

`appforge taches suivante` → selon `action` :

- `tranche` → étapes a à d ci-dessous, puis recommence.
- `humain`, `jalon`, `bloque`, `termine` → étape 3 ou 4.

**a. Démarrer.** `appforge taches demarrer T-NN`.

**b. Développer.** Lance l'agent indiqué par `palier`, **au premier plan** (`run_in_background: false`) : tu attends son compte rendu, tu ne fais rien d'autre pendant ce temps.

- essai 1 ou 2 → agent `plugin-appforge:developpeur` ;
- essai 3 (`renfort: true`) → agent `plugin-appforge:developpeur-renfort`.

**Modèle.** La réponse de `appforge taches suivante` contient `moyens` : pour le développeur et pour l'évaluateur, le modèle conseillé d'après la taille de la tranche, le numéro d'essai et le profil choisi au plan. Passe ce modèle à l'agent (`moyens.developpeur.modele`) ; s'il vaut `null`, ne précise aucun modèle.

Consigne à lui donner, rien de plus : l'identifiant de la tranche, le numéro d'essai, la consigne du palier, et « suis `appforge doc procedure-tranche`, partie 2 ». Au deuxième essai, ajoute : « commence par lire `projet/evaluations/T-NN.md` et écris ton diagnostic avant de coder ». Au troisième, ne transmets **aucun** récit des essais précédents, seulement le chemin du rapport d'évaluation.

Son compte rendu dit `terminé` ou `échec` avec un type. S'il dit `échec` → étape d.

**c. Évaluer.** Lance l'agent `plugin-appforge:evaluateur`, au premier plan lui aussi, avec le modèle `moyens.evaluateur.modele`, et pour consigne seulement : l'identifiant de la tranche et le numéro d'essai. Ne lui transmets pas le compte rendu du développeur. Il rend `accepté` ou `refusé` et écrit `projet/evaluations/T-NN.md`.

**d. Conclure.**

- Accepté → `appforge taches valider T-NN`. Si la commande refuse (preuve en échec, rapport manquant, mutant survivant), traite-le comme un refus.
- Refusé ou échec → `appforge taches echec T-NN --type <code|environnement|secret|decision> --raison "<une phrase précise>"`.
  - Réponse `reessayer` → retourne en b avec le nouveau palier.
  - Réponse `bloquee` → `appforge taches annuler-travail T-NN`, puis ajoute une entrée dans `projet/BLOCAGES.md` : la tranche, ce qui a été essayé, ce qui manque, ce que la personne peut faire. Continue avec `appforge taches suivante`.

Ne valide jamais sans rapport accepté, ne modifie jamais `projet/taches.json`, `projet/evaluations/` ni un test pour faire passer une tranche. Après chaque tranche validée, une ligne à la personne : « ✔ T-NN — <titre> (n/total) ».

**e. Point de passation.** Après chaque tranche validée, et seulement là (jamais pendant qu'une tranche est en cours) :

```bash
appforge passation point --motif construction --fait "T-NN validée (n/total)."
```

Puis fais exactement ce que la commande répond, rien de plus. `CONTINUER` : passe à la tranche suivante. `PASSATION` : dis à la personne ce que la commande indique et termine ton tour, sans arrêter la boucle : une conversation neuve la reprendra là où elle en est.

## 3. S'arrêter pour une bonne raison

Les seules raisons d'arrêt (liste fermée) :

1. **Étape à essayer** (`jalon`) → étape 4.
2. **La personne doit agir** (`humain`) : explique l'action ou la dépense en langage simple, pas à pas. Dépense acceptée → `appforge taches accord T-NN`. Action faite → `appforge taches valider T-NN --humain`.
3. **Plus rien de faisable** (`bloque`) : résume chaque blocage (une phrase : ce qui coince, ce qu'il faudrait) et propose la suite : fournir ce qui manque puis `appforge taches debloquer T-NN`, ou changer le besoin avec `/plugin-appforge:modifier`.
4. **Tout est construit** (`termine`).
5. **Limite d'usage ou erreur répétée de l'outil** : dis-le, rien n'est perdu, `/plugin-appforge:construire` reprendra.

Avant de t'arrêter pour une de ces raisons : `appforge etat boucle arreter --raison "<raison>"`.

Tout le reste (un test qui échoue, un doute de conception, une tranche longue) n'est **pas** une raison d'arrêt : choisis l'option raisonnable, note-la dans `projet/QUESTIONS.md` (« À valider »), continue.

## 4. Étape à essayer

Quand `suivante` répond `jalon` :

1. `appforge etat etape jalon`, puis `git add -A` et `git commit -m "Jalon N prêt à essayer"`, puis `appforge etat boucle arreter --raison "étape à essayer"`.
2. Point de passation, avant de présenter l'étape :

   ```bash
   appforge passation point --motif jalon --fait "Étape N prête à essayer : toutes ses tranches sont validées." --question "Le verdict de la personne sur l'étape N"
   ```

   Puis fais exactement ce que la commande répond, rien de plus. `ENCHAINER` : continue ci-dessous, dans cette conversation. `PASSATION` : dis ce que la commande indique et termine ton tour ; la conversation neuve présentera l'étape.
3. Explique en langage simple : ce qui est construit, **comment l'essayer** (la commande de la fiche de stack, l'adresse à ouvrir, 3 à 5 choses précises à tester tirées des critères), ce qui a été décidé sans elle (`projet/QUESTIONS.md`, « À valider »), ce qui est bloqué s'il y en a.
4. Demande son verdict. Arrête-toi là.

À son retour :

- « C'est bon » → `appforge taches jalon-valider N`, `appforge etat etape construction`. Jalon suivant : écris d'abord `projet/phases/jalon-<N+1>-<nom>.md` en tenant compte de ses retours, enregistre (`git add -A`, `git commit -m "Jalon N validé"`), puis le point de passation ci-dessous, puis reprends l'étape 1.
- Un défaut par rapport à ce qui était prévu → décris-le dans un fichier JSON de tranche de type `retouche` et `appforge taches ajouter <fichier>`, puis `appforge etat etape construction`, puis le point de passation ci-dessous, puis reprends l'étape 1.

Point de passation après le verdict (ses retours sont déjà écrits dans les fichiers) :

```bash
appforge passation point --motif verdict --fait "Verdict de la personne sur l'étape N : <c'est bon | défaut noté en retouche T-NN>."
```

Puis fais exactement ce que la commande répond, rien de plus. `ENCHAINER` : continue ici, à l'étape 1. `PASSATION` : dis ce que la commande indique et termine ton tour ; la conversation neuve construira la suite.

- Une envie nouvelle → `/plugin-appforge:modifier`.
- Dernier jalon validé → `appforge etat etape termine`, et présente `/plugin-appforge:publier`.
