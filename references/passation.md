# Passation : changer de conversation aux bons moments

Une conversation longue coûte cher et finit par oublier. Le plugin change donc de conversation tout seul, à des moments sûrs, et la suivante reprend sans que la personne ait rien à taper. Tout l'état est dans le dossier `projet/` : rien d'important ne vit seulement dans la conversation.

## Ce que fait une procédure à un point sûr

Elle lance une seule commande :

```bash
appforge passation point --motif <motif> --fait "<ce qui vient d'être fait, en une phrase>"
```

Ajoute `--question "<la question>"` si une question attend la personne.

Les motifs :

- `etape` : une étape vient d'être validée par la personne (interview, maquette, plan) ;
- `construction` : une tranche vient d'être validée, on est entre deux tranches ;
- `jalon` : une étape à essayer est prête, avant de la présenter ;
- `verdict` : la personne a donné son verdict sur une étape à essayer, avant de construire la suite ;
- `modification` : la personne a accepté une modification, avant de la construire.

La commande est refusée au milieu d'une tranche : une passation ne coupe jamais un travail en cours. Ne la lance pas non plus pendant qu'une question est posée à la personne sans l'écrire dans `--question`.

## Ce que répond la commande

La première ligne dit la décision. Fais exactement ce que la commande répond, rien de plus.

- `DÉCISION : ACCORD` — l'accord de la personne n'a jamais été demandé. Pose la question indiquée, lance `appforge passation accord oui` ou `non` selon sa réponse, puis relance la même commande `point`.
- `DÉCISION : ENCHAINER` — la conversation est encore légère : pas de changement. Selon ce que dit la commande, continue la procédure en cours, ou lance `appforge passation reprendre` et suis la procédure affichée.
- `DÉCISION : CONTINUER` — en construction : pas de changement, continue la boucle.
- `DÉCISION : PASSATION` — la conversation est lourde : la note est écrite. Dis à la personne ce que la commande indique, puis termine ton tour. Avec le lanceur, une conversation neuve s'ouvre seule ; sinon la personne tape `/clear`.
- `DÉCISION : PROPOSER` — la personne a refusé le changement automatique : dis-lui quelle est la suite et arrête-toi, comme avant.
- `DÉCISION : PILOTE` — session du pilote automatique : rien à faire, suis ta consigne.

Si la commande échoue, ne force rien : dis à la personne quelle est la suite, et arrête-toi.

## Ce que fait la conversation neuve

Le hook de démarrage signale « Passation en attente ». La règle du projet (`AGENTS.md`, rubrique « Passation ») dit alors de reprendre seule :

```bash
appforge passation reprendre
```

La commande affiche où on en est, la question en attente s'il y en a une, et la procédure à suivre. Elle ne marche que si une note de passation existe : une phrase anodine ne lance donc jamais une étape lourde.

Elle contrôle elle-même l'accord de la personne, la note et l'état du projet : rien à vérifier à la main avant de la lancer. Si le projet a changé depuis la note, elle ne lance rien et le dit. Relancée dans la même conversation, elle réaffiche la même chose sans rien changer.

Après un `/clear` tapé par la personne, on ne lui redemande pas si elle veut reprendre : ce `/clear` est son geste pour continuer.

À une étape prête à essayer, la conversation neuve présente d'abord l'étape et dit comment l'essayer, puis demande le verdict.

## Garde-fous

- Jamais au milieu d'une tranche, ni pendant qu'un agent travaille.
- Pas de passation tant que la conversation est légère (seuils : `appforge passation mesure`). Sans réglage du projet, le seuil s'adapte au poids de la session à son démarrage : il faut un vrai travail depuis le démarrage pour changer de conversation.
- Pas de nouvelle passation si rien n'a avancé depuis la précédente ; six par heure au plus ; trois réveils au plus pour une même note.
- Sans lanceur, une construction en cours ne s'arrête jamais pour demander `/clear`.
- Le pilote automatique n'est pas concerné : il ouvre déjà une session neuve par tranche.

Autres commandes : `appforge passation lire` (la note en clair et les contrôles, sans rien modifier), `mesure` (taille de la conversation et seuils), `etat` (tout l'état), `annuler` (abandonner la note en attente).
