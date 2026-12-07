# Essai réel de la passation — 6 décembre 2026

Cet essai répond à l'étape 6 du chantier « passation automatique » : mener un petit projet assez loin pour voir au moins un changement d'étape et une passation en pleine construction, sans geste de la personne. Tout ce qui est écrit ici a été vu sur ce poste.

## Conditions

- Claude Code 2.1.337, abonnement Claude Max, aucune clé payante.
- Modèle : celui du poste, Fable 5.2, effort « xhigh ». Mode de permission du poste : automatique.
- Dossier d'essai neuf et vide, hors du projet `maintenance-pv`.
- Claude ouvert par le lanceur du plugin, dans un terminal à part.
- Plugin chargé depuis la copie de travail (option `--plugin-dir`).
- Un réglage propre à l'essai : la session ne pouvait pas publier de page en ligne (option `--disallowedTools mcp__claude-artifacts`), pour que rien ne soit publié sans accord.
- Un autre réglage propre à l'essai : les seuils du dossier baissés à 45 000 jetons au changement d'étape et 50 000 en construction, pour voir une passation après chaque tranche. Ils ont été écrits de l'extérieur, pendant que la session attendait une réponse.
- L'idée jouée : une page pour compter les verres d'eau bus dans la journée.

## Ce que « la personne » a fait

Elle n'a fait que répondre aux questions posées :

1. L'idée de départ, avec la commande `/plugin-appforge:creer`.
2. Une réponse à la question du pourquoi. Une validation de la restitution.
3. Un choix sur le démarrage de l'application (« Je la lance moi-même »).
4. « Oui » à la validation de l'interview.
5. « Oui » à la question d'accord pour l'enchaînement automatique (posée une seule fois).
6. « Oui » au navigateur de test (déjà présent sur le poste : rien n'a été téléchargé hors du dossier).
7. « Tout me va » sur la maquette, puis « Oui, on construit ».
8. Quatre réponses sur le plan : oui au découpage, oui au réglage des autorisations, non au modèle le plus puissant, rythme économe.

Elle n'a tapé aucune commande pour passer d'une étape à l'autre, et n'a copié aucun texte.

## Les gestes qui ont quand même été nécessaires

- **Une fois : la question « dossier de confiance » de Claude Code.** À la première réouverture par le lanceur, Claude Code a demandé s'il pouvait faire confiance au dossier. Le plugin ne répond pas à cette question à la place de la personne. Il a fallu choisir « Yes, I trust this folder ». La question ne s'est plus posée ensuite, même quand les réglages du dossier ont changé au moment du plan.
- **Sans rapport avec la passation, mais gênant : des demandes de permission pendant la construction.** Après le plan, le dossier passe dans le mode de permission réglé par le plugin (« accept edits », avec bac à sable). Certaines commandes de l'assistant développeur ne peuvent pas être vérifiées d'avance par Claude Code, qui demande alors une permission. Chaque session neuve revient à ce mode. Remède vérifié : ouvrir avec `./atelier --permission-mode auto`. Le lanceur transmet l'option à chaque session qu'il ouvre.

## La preuve

Commande, relançable tant que les enregistrements des sessions existent sur ce poste :

```
node tests/reel/preuve.mjs docs/essais/passation-2026-12-06.trace.jsonl
```

Elle vérifie, pour chaque passation : la note est écrite avant la fin de l'ancienne session ; la session neuve est une autre session ; elle lance la reprise d'elle-même ; aucun message de la personne entre les deux ; rien d'autre que des lectures avant la reprise.

Résultat :

```
Passation 1 — etape, étape « maquette » : PROUVÉE
  Écrit avant : note de 17:10:08, par la session dcbb3c3c, conversation de 122793 jetons.
    Vient d'être fait : Interview validée : brief, exigences et décisions écrits.
    Prochaine action : construire la maquette et la présenter écran par écran.
    Question en attente : aucune.
  Fin de l'ancienne session : 17:10:11, fermée par le lanceur.
  Session neuve : c6e564ae, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (2 action(s), toutes en lecture seule) :
    - pwd && ls -la && ls -la projet projet/journal 2>/dev/null
    - for f in AGENTS.md CLAUDE.md atelier projet/PROGRESSION.md projet/etat.json projet/journal/passations.jsonl pr…
  Puis elle a lancé : appforge passation reprendre (note reprise à 17:12:54).
  Message de la personne avant la reprise : aucun. Geste : réponse à la question de confiance de Claude Code (attente de 140 s à la réouverture).

Passation 2 — etape, étape « plan » : PROUVÉE
  Écrit avant : note de 17:24:23, par la session c6e564ae, conversation de 159933 jetons.
    Vient d'être fait : Maquette validée par la personne.
    Prochaine action : préparer le plan et le faire valider.
    Question en attente : aucune.
  Fin de l'ancienne session : 17:24:27, fermée par le lanceur.
  Session neuve : 343e833f, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (2 action(s), toutes en lecture seule) :
    - pwd && grep -n -i -A 30 "passation" AGENTS.md | head -120
    - appforge passation lire
  Puis elle a lancé : appforge passation reprendre (note reprise à 17:24:47).
  Message de la personne avant la reprise : aucun. Geste : aucun.

Passation 3 — etape, étape « construction » : PROUVÉE
  Écrit avant : note de 17:34:16, par la session 343e833f, conversation de 159418 jetons.
    Vient d'être fait : Plan validé et verrouillé.
    Prochaine action : construire la tranche T-01 « Socle : l'application démarre et affiche la page « Aujourd'hui » » (essai 1/3), puis les suivantes.
    Question en attente : aucune.
  Fin de l'ancienne session : 17:34:20, fermée par le lanceur.
  Session neuve : f3834e5f, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (2 action(s), toutes en lecture seule) :
    - pwd; ls; appforge passation lire
    - grep -n -i -A 30 "passation" AGENTS.md | head -120
  Puis elle a lancé : appforge passation reprendre (note reprise à 17:34:50).
  Message de la personne avant la reprise : aucun. Geste : aucun.

Passation 4 — construction, étape « construction » : PROUVÉE
  Écrit avant : note de 18:19:37, par la session f3834e5f, conversation de 75664 jetons.
    Vient d'être fait : T-01 validée (1/11).
    Prochaine action : construire la tranche T-02 « Voir le compte du jour et l'objectif » (essai 1/3), puis les suivantes.
    Question en attente : aucune.
  Fin de l'ancienne session : 18:19:41, fermée par le lanceur.
  Session neuve : 4f3d8143, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (2 action(s), toutes en lecture seule) :
    - pwd; ls; echo "-----"; grep -n -i -A 40 "passation" AGENTS.md | head -150
    - appforge passation lire
  Puis elle a lancé : appforge passation reprendre (note reprise à 18:20:02).
  Message de la personne avant la reprise : aucun. Geste : aucun.

Bilan : 4 passation(s), 4 prouvée(s) — 3 à un changement d'étape, 1 en pleine construction ; 3 sans aucun geste.
Preuve complète.
```

Après la passation 4, la session neuve a annoncé : « Reprise faite : la première tranche est validée, une sur onze. Je commence la deuxième. » Le journal du projet d'essai porte la ligne « Boucle de construction reprise après une passation (relance 0/10) » : les compteurs de la boucle n'ont pas été remis à zéro.

## Autres vérifications faites en vrai

- **Répétition, avec un modèle léger et le bac à sable allumé** : passation complète par le lanceur, en 40 secondes.
- **Quitter ne relance rien** : en quittant Claude, le lanceur s'est arrêté (code 0), sans rouvrir de session.
- **Rien ne démarre seul sans passation en attente** : le dossier rouvert avec `./atelier` est resté en attente de la personne.
- **Le fichier `./atelier` créé par le plugin fonctionne**, et transmet ses options (`--permission-mode auto` : Claude s'est ouvert en mode automatique).

## Défauts trouvés pendant l'essai, et corrigés avec leurs tests

1. Dans un dossier tout neuf, la première conversation démarre avant que le projet existe. La taille de la conversation était « indisponible », et la fin de l'interview n'aurait jamais donné de passation. Corrigé : l'enregistrement est retrouvé par l'identifiant de la session.
2. La session neuve vérifiait les fichiers à la main et coupait la réponse de la commande de reprise. Corrigé : la commande fait les contrôles elle-même, se relance sans dégât, et `appforge passation lire` montre la note en quelques lignes. Dès la passation 2, la session neuve a utilisé cette commande courte.
3. Le seuil de départ de 60 000 jetons était trop bas : une session neuve pèse déjà 42 000 jetons, 61 000 une fois la reprise faite. Corrigé : sans réglage du projet, le seuil s'adapte au poids de la session à son démarrage.
4. Rien ne prévenait la personne de la question « dossier de confiance ». Corrigé : le plugin affiche le geste à trois endroits.
5. Sans le lanceur, après `/clear`, la session neuve s'est réveillée mais a demandé « voulez-vous que je reprenne ? ». Corrigé : le réveil et la règle du projet disent que c'est la personne qui vient de taper `/clear` pour continuer. Refait en vrai, voir ci-dessous.

## Ce que l'essai a consommé

Mesuré dans les enregistrements des sessions (cinq sessions principales, plus les assistants) :

- 809 000 jetons lus pour la première fois ;
- 16,9 millions de jetons relus (la mémoire tampon : bien moins chers, mais ils comptent) ;
- 217 000 jetons écrits.

À la fin de la journée, Claude Code affichait : « You've used 95% of your 5-hour limit ». Autrement dit, 95 % de l'usage permis par l'abonnement sur cinq heures était consommé. Ce chiffre compte aussi le travail de construction du plugin fait dans la même période, pas seulement l'essai.

Par session : l'interview a fini à 123 000 jetons de conversation, la maquette à 160 000, le plan à 160 000. La session de construction d'après est repartie à 42 000.

## Ce que l'essai n'a pas montré

- **La passation à une étape à essayer, avec une question en attente.** Il aurait fallu construire sept tranches. Ce cas est couvert par les tests automatiques, pas par cet essai.
- **Une vraie limite d'usage pendant une construction.** Tests automatiques seulement.
- **Le pilote automatique suivi d'une reprise.** Tests automatiques seulement.
- **Un deuxième changement de session en construction.** L'essai a été arrêté après le premier, pour ne pas consommer davantage.

## Vérification complémentaire : le cas sans lanceur

Claude ouvert normalement, avec `claude`, dans un dossier neuf préparé par les commandes du plugin (accord donné, interview marquée comme validée, seuils baissés). Après un premier échange, la session déclare un point sûr. Le plugin écrit la note et affiche :

```
Pour continuer avec une mémoire neuve, tape /clear puis Entrée. La suite reprendra toute seule.
```

« La personne » tape `/clear`. Résultat, après la correction du défaut 5 :

- **Modèle léger** : la session neuve lit la note (`appforge passation lire`), lance la reprise neuf secondes après le `/clear`, puis commence la maquette.
- **Modèle du poste (Fable 5.2)** : la session neuve relit les règles du projet et la note, lance la reprise seize secondes après le `/clear`.

Preuve du second cas, par la même commande :

```
Passation 1 — etape, étape « maquette » : PROUVÉE
  Écrit avant : note de 18:34:40, par la session b24df5ac, conversation de 50764 jetons.
    Vient d'être fait : Interview validée.
    Prochaine action : construire la maquette et la présenter écran par écran.
    Question en attente : aucune.
  Fin de l'ancienne session : 18:34:47.
  Session neuve : 066246eb, réveillée 1 fois.
  Avant de reprendre, elle a vérifié les fichiers (7 action(s), toutes en lecture seule) :
    …
  Puis elle a lancé : appforge passation reprendre (note reprise à 18:35:03).
  Message de la personne avant la reprise : aucun. Geste : /clear.
```

Deux constats de cette vérification :

- Avant la correction, la même manipulation avec le modèle léger avait échoué une fois : la session avait posé la question au lieu de reprendre.
- Une commande `point` lancée dès la toute première réponse d'une session ne donne pas de passation : la taille de la conversation n'est pas encore mesurable. C'est le repli prévu. En usage normal, un point sûr n'arrive jamais à la première réponse.

Suite, le lendemain : `docs/essais/passation-2026-12-07.md` (étape prête à essayer avec une question en attente ; pilote suivi d'une reprise).
