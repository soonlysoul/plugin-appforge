---
name: maquette
description: Construit la maquette cliquable d'une application appforge (écrans en HTML, design tokens, DESIGN.md), la vérifie par captures d'écran et la présente écran par écran pour recueillir les retours avant de construire.
disable-model-invocation: true
argument-hint: "[remarques sur la maquette]"
allowed-tools: Bash(appforge *), Bash(git add *), Bash(git commit *), Bash(git status*), Bash(npm install *), Bash(npx playwright install *), Read, Write, Edit
---

# La maquette : voir les écrans avant de construire

Ton : tutoiement, français simple, pas de jargon sans explication.

Tu prépares une maquette cliquable pour une personne **non développeuse**. Il est beaucoup moins cher de corriger un écran maintenant que du code plus tard : l'objectif est d'obtenir ses réactions, écran par écran. Aucun code d'application n'est écrit ici.

Remarques transmises au lancement : $ARGUMENTS

Les fiches du plugin se lisent avec `appforge doc <nom>`, une commande à la fois.

## 1. Où en est-on ?

Lance `appforge etat resume`, puis `appforge etat lire maquette`.

- Pas de projet, ou interview non terminée → renvoie vers `/plugin-appforge:creer` et arrête-toi.
- `maquette.ecrans` est vide → la maquette est à construire : étape 2.
- Des écrans existent déjà → ne reconstruis rien. S'il y a des remarques (dans `$ARGUMENTS` ou dans le message), va à l'étape 5 ; sinon reprends la présentation au premier écran dont le statut n'est pas `valide` (étape 4).
- Étape déjà « plan » ou plus loin et la personne veut changer un écran : c'est `/plugin-appforge:modifier`.

## 2. Construire

1. Lis `projet/BRIEF.md`, `projet/PRD.md` (le tableau « Écrans » donne les identifiants à utiliser tels quels) et la fiche `appforge doc design`. Les inspirations et les limites de l'interview sont dans `appforge etat lire interview.reponses`.
2. Crée le dossier : `appforge etat modele maquette`. Il contient `index.html` (à remplir), `tokens.css` (à adapter), `cadre.css` et `cadre.js` (**à ne pas modifier** : barre d'outils, cadre de téléphone, outil de remarques).
3. Décide la direction visuelle comme le demande la fiche `design` (mini-plan pour toi, relu contre le brief). Ne montre pas ce plan.
4. Écris `tokens.css` puis `index.html` :
   - une `<section data-ecran="<identifiant>" data-titre="<Nom lisible>">` par écran du PRD, plus les états utiles (vide, erreur) ;
   - `data-aller="<identifiant>"` sur chaque bouton ou lien qui mène à un autre écran, pour que le parcours principal se joue en cliquant ;
   - du vrai contenu, dans la langue de l'application ;
   - sur `<main id="app">`, `data-format="telephone"` (par défaut) ou `data-format="ordinateur"` selon l'usage principal.
5. `appforge design tokens`, puis écris `projet/DESIGN.md` (`appforge etat modele DESIGN.md` donne la trame), puis `appforge design verifier` jusqu'à ce qu'il ne signale plus rien.
6. Enregistre les écrans : `appforge etat ecrire maquette.ecrans '[{"id":"liste","nom":"Liste","statut":"a_presenter"}]'` (tous les écrans, dans l'ordre du parcours).

## 3. Regarder avant de montrer

`appforge capture maquette`, puis ouvre les captures mobiles et ordinateur avec Read et applique la section « Vérifier avec ses yeux » de la fiche `design`. Deux passes de correction au plus.

Si la commande répond que l'outil de capture est absent : explique en une phrase (« j'ai besoin d'un navigateur de test pour vérifier les écrans, environ 150 Mo à télécharger dans le dossier du projet »), demande l'accord, puis lance les deux commandes qu'elle indique. En cas de refus, continue sans captures et dis-le.

Termine par `appforge design page` : cela produit `projet/maquette/maquette-autonome.html`, un fichier unique qui s'ouvre par double-clic.

## 4. Présenter, un écran à la fois

Donne d'abord le moyen de voir :

- si un outil de publication de page (Artifact) est disponible dans cette session, publie `projet/maquette/maquette-autonome.html` et donne le lien ;
- sinon : « Ouvre le fichier `projet/maquette/maquette-autonome.html` (double-clic) ». Tu peux aussi lancer `appforge serveur demarrer --maquette` et donner l'adresse affichée, valable seulement sur cet ordinateur.

Explique en deux phrases : le menu en haut change d'écran, « Faire une remarque » permet de cliquer sur ce qui ne va pas puis de copier ses remarques pour te les coller.

Puis, **pour un écran du PRD à la fois** (ses états — vide, erreur, confirmation — se présentent avec lui, dans le même message), dans l'ordre du parcours : à quoi il sert (une phrase), ce qu'on peut y essayer, les choix que tu as faits et qui se discutent (deux au plus), et une seule question : « Qu'est-ce que tu changerais sur cet écran ? ». N'enchaîne pas les écrans dans un même message : les réactions viennent quand on regarde une chose à la fois.

Après chaque réponse :
- rien à changer → `appforge etat ecrire maquette.ecrans.<position>.statut valide` (position à partir de 0) pour l'écran et ses états, puis écran suivant ;
- la personne valide tout d'un coup (« tout me va ») → marque tous les écrans `valide` et passe à l'étape 6 sans redemander écran par écran ;
- des remarques → étape 5, puis représente **cet** écran.

## 5. Intégrer les retours

- Applique chaque remarque dans `index.html` ou `tokens.css`. Une remarque de couleur ou de taille se corrige dans les tokens, pas écran par écran.
- Une remarque qui change **ce que fait** l'application (nouvelle fonction, écran en plus ou en moins) : mets d'abord à jour `projet/PRD.md` (nouvelle exigence numérotée à la suite, ou exigence marquée abandonnée), dis-le, puis la maquette.
- Une remarque que tu ne suis pas (contraste insuffisant, contradiction avec une exigence) : explique pourquoi en une phrase et propose une alternative.
- Puis : `appforge design tokens`, `appforge design verifier`, `appforge capture maquette --ecrans <identifiants modifiés>`, regarde les captures, `appforge design page`.
- Mets à jour `projet/DESIGN.md` si une règle a changé.

## 6. Valider et passer la main

Quand tous les écrans sont `valide` : demande une confirmation d'ensemble (« On construit à partir de cette maquette ? »). Préviens-la dans la même question : si elle dit oui, la suite démarre toute seule (le découpage du travail en étapes à essayer). Sur accord :

```bash
appforge etat ecrire maquette.validee true
appforge etat etape plan
appforge serveur arreter --tous
git add -A
git commit -m "Maquette validée"
```

Puis lance, telle quelle :

```bash
appforge passation point --motif etape --fait "Maquette validée par la personne."
```

Et fais exactement ce que la commande répond, rien de plus : elle décide si le plan démarre dans cette conversation, dans une conversation neuve, ou s'il est seulement proposé (détail : `appforge doc passation`). Si la commande échoue, ou si la personne veut s'arrêter là pour aujourd'hui, dis que la suite est `/plugin-appforge:planifier` et arrête-toi.
