# Essais complémentaires de la passation — 7 décembre 2026

Suite de `docs/essais/passation-2026-12-06.md`. Ces essais visent deux cas que le grand essai n'avait pas montrés : la passation quand une étape est prête à essayer, avec une question en attente ; et le pilote automatique suivi d'une reprise à l'ouverture de Claude. Tout ce qui est écrit ici a été vu sur ce poste.

## Conditions

- Claude Code 2.1.337, abonnement Claude Max, aucune clé payante.
- Sessions courtes, pour consommer peu : surtout un modèle léger, et une fois le modèle du poste (Fable 5.2).
- **Projets d'exemple, pas de vraie application.** Chaque dossier d'essai est préparé par les commandes du plugin : un plan de quatre morceaux, dont les trois premiers sont marqués validés. L'étape 1 est donc « prête à essayer », mais il n'y a rien à ouvrir. Ce qui est essayé, c'est la passation, pas la construction.
- Claude ouvert par le lanceur, dans un terminal à part. Comme la veille, la session ne pouvait pas publier de page en ligne.
- L'essai `maintenance-pv` tournait en même temps (cinq sessions ouvertes dans son dossier). Rien n'y a été touché, ni dans l'original du plugin.

## Essai A — une étape prête à essayer, par le lanceur

La session déclare le point sûr « étape à essayer », avec la question en attente « Le verdict de la personne sur l'étape 1 ». Le plugin écrit la note, le lanceur ferme la session et en ouvre une neuve.

| Essai | Modèle | Texte du réveil | Résultat |
|---|---|---|---|
| 19 | léger | celui de la veille | La session neuve lit la note, puis demande : « Dites-moi si je la lance maintenant ». Sa raison : « Elle peut lancer des actions, et vous n'avez pas encore confirmé dans cette session. » **Pas de reprise seule.** |
| 20 | léger | corrigé, première version | Même prudence. Sa raison : la commande « note que la passation est reprise ». **Pas de reprise seule.** |
| 21 | léger | corrigé, première version | **Reprise seule**, 14 secondes après la réouverture. La session constate qu'il n'y a pas d'application à essayer, le dit, et demande quoi faire. |

Dans les deux cas sans reprise, rien n'est perdu : la session dit où on en est et attend. Un mot de la personne suffit.

## Essai B — le pilote s'arrête, puis Claude est rouvert par le lanceur

Le pilote automatique est lancé sur le projet d'exemple. Il n'a rien à construire : il s'arrête tout de suite, « étape 1 prête à essayer », et laisse une note. Par sécurité, il tournait avec le faux `claude` des tests : zéro appel. Ensuite Claude est ouvert par le lanceur, avec le texte de réveil corrigé (version finale).

| Essai | Modèle | Résultat |
|---|---|---|
| 22 | léger | **Reprise seule.** La session présente l'étape, dit qu'elle ne trouve pas d'application à essayer, et demande le verdict. |
| 23 | léger | **Reprise seule.** Même constat, et elle propose de reprendre l'interview. |
| 24 | celui du poste | **Reprise seule**, 32 secondes après la note du pilote. Elle présente l'étape, dit qu'il n'y a rien à ouvrir, et demande le verdict avec trois réponses possibles. |

Preuve de l'essai 24 (trace gardée dans `docs/essais/passation-2026-12-07-pilote.trace.jsonl`) :

```
Passation 1 — jalon, étape « construction » : PROUVÉE
  Écrit avant : note de 09:28:09, note écrite hors d'une conversation (pilote automatique ou limite d'usage).
    Vient d'être fait : Le pilote automatique a construit toutes les tranches de l'étape 1.
    Prochaine action : présenter l'étape 1 « Premier » à la personne, lui dire comment l'essayer, et recueillir son verdict.
    Question en attente : Le verdict de la personne sur l'étape 1 « Premier ».
  Session neuve : ef96800a, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (3 action(s), toutes en lecture seule)
  Puis elle a lancé : appforge passation reprendre (note reprise à 09:28:41).
  Message de la personne avant la reprise : aucun. Geste : aucun.
```

## Ce que ces essais ont changé dans le plugin

Chaque point a d'abord son test.

1. **Le réveil donne plus de faits.** La suite notée et la question en attente ; qui a ouvert la session (le lanceur, lancé par la personne) ; depuis quand son accord est enregistré ; ce que fait la commande de reprise (elle ne construit rien : elle contrôle, puis affiche la procédure). Cela reste un constat du hook, jamais un ordre ni un faux message de la personne.
2. **La règle du projet le dit aussi.** Dans la conversation neuve, la personne n'a encore rien écrit : c'est normal. Son accord, donné une fois, vaut pour chaque reprise.
3. **À une étape prête à essayer, l'ordre est le bon.** La reprise demandait de poser la question en attente avant de suivre la procédure. Pour une étape à essayer, elle dit maintenant : présenter l'étape et comment l'essayer, puis demander le verdict.
4. **Petite retouche.** Une question en attente qui finit par un point d'interrogation n'est plus suivie d'un point.
5. **La commande de preuve.** Elle reconnaît `sed -n '…p'` comme une lecture, et sait qu'une note du pilote n'a pas d'ancienne session.

## Le compte honnête des reprises, tous essais réels confondus

- **Modèle du poste (Fable 5.2) : 6 reprises seules sur 6.** Quatre par le lanceur le 6 décembre, une après `/clear`, une après le pilote.
- **Modèle léger, par le lanceur : 4 reprises seules sur 6.** Les deux refus datent d'avant la version finale du texte ; avec elle : 2 sur 2. C'est trop peu d'essais pour promettre un taux.
- **Modèle léger, après `/clear` : 1 sur 2.** Le refus date d'avant la correction.

À retenir : la session neuve garde son jugement. Avec un modèle léger, elle peut demander une confirmation avant de reprendre. Dans ce cas elle dit où on en est, et un mot suffit.

## Ce que ces essais ont consommé

Mesuré dans les enregistrements des six dossiers d'essai : 237 000 jetons lus pour la première fois, 1,56 million de jetons relus, 17 000 jetons écrits. Presque tout sur le modèle léger. L'essai 24, seul sur le modèle du poste : 27 000 jetons neufs, 271 000 relus, 4 400 écrits.

## Ce qui reste à voir en vrai

- Une étape à essayer avec une vraie application construite (ici, le projet était un exemple vide).
- Une vraie limite d'usage en pleine construction.
- Le pilote construisant vraiment des morceaux avant de s'arrêter.
- Une longue construction avec les seuils normaux.
