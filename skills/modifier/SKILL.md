---
name: modifier
description: Change une application appforge déjà planifiée ou construite - une retouche (texte, couleur, taille, détail d'un écran) ou une évolution (nouvel écran, nouvelle règle, nouvelle donnée). Mesure d'abord la taille du changement, puis suit la voie rapide ou le parcours complet. À utiliser dans un projet appforge quand l'utilisateur dit « je voudrais changer… », « ajoute… », « finalement… », « ça ne me plaît pas… ».
argument-hint: "[ce que tu veux changer]"
allowed-tools: Bash(appforge *), Bash(git add *), Bash(git commit *), Bash(git status*), Read, Write, Edit, Agent
---

# Modifier l'application

Ton : tutoiement, français simple, pas de jargon sans explication.

Demande : `$ARGUMENTS` (si vide : « Qu'est-ce que tu voudrais changer ? »).

Un changement suit le même chemin que le reste : il entre dans le plan comme une tranche, il est construit, jugé par l'évaluateur, prouvé. On ne modifie jamais le code « vite fait » en dehors de la boucle : c'est ce qui garde l'application fiable. Ce qui varie, c'est la préparation.

Français simple, une commande à la fois.

## 1. Situer

1. `appforge etat resume`, puis `appforge pilote etat`. Pilote en marche → il faut l'arrêter d'abord (`/plugin-appforge:pilote arreter`) ; arrête-toi.
2. Étape interview ou maquette : rien n'est encore construit — renvoie vers `/plugin-appforge:creer` ou `/plugin-appforge:maquette`, qui acceptent les changements directement. Arrête-toi.
3. Reformule la demande en une phrase et fais-la confirmer si elle est ambiguë (une seule question).

## 2. Mesurer : retouche ou évolution ?

**Retouche (voie rapide)** — toutes ces conditions à la fois :

- l'apparence ou la formulation change (texte, couleur, taille, espacement, ordre d'éléments, icône), ou un défaut par rapport à ce qui était prévu est corrigé ;
- aucun écran nouveau, aucune donnée nouvelle, aucune règle nouvelle, aucun service extérieur ;
- aucune exigence du PRD n'est contredite ni ajoutée ;
- un ou deux écrans touchés.

**Évolution (parcours complet)** — dès qu'une condition manque : nouvel écran, nouvelle information enregistrée, nouvelle règle (« au-delà de 10 articles… »), connexion des utilisateurs, envoi de messages, paiement, service extérieur, ou changement d'une exigence existante.

Dans le doute, c'est une évolution. Dis à la personne ce que tu as conclu, en une phrase, avec la raison.

## 3a. Voie rapide

1. Lis l'endroit concerné : `docs/comprendre/ou-modifier-quoi.md` et le `feature.json` de la fonctionnalité si elles existent, sinon le code de l'écran.
2. Une couleur, une police ou un espacement se change dans `projet/maquette/tokens.css` et `projet/DESIGN.md`, jamais en dur dans un écran : la tranche le dira.
3. Écris `projet/modifs/T-NN.json` (`T-NN` = numéro suivant le dernier de `appforge taches liste`) :
   ```json
   { "tranches": [ { "id": "T-17", "titre": "…", "type": "retouche", "jalon": 2, "exigences": [], "ecrans": ["liste"], "dependances": [], "complexite": 2, "preuve": "npm run verifier", "depense": "aucune", "criteres": ["…critère observable dans l'application…"] } ] }
   ```
   - `jalon` : le jalon en cours. Si tous les jalons sont validés, ajoute un nouveau jalon dans le même fichier : `"jalons": [ { "n": <dernier + 1>, "nom": "Retouches", "description": "…" } ]`.
   - Critères : ce qu'on verra, précisément (« le bouton affiche "Mettre dans la liste" »), et « les parcours existants passent toujours ».
4. `appforge taches ajouter projet/modifs/T-NN.json`, puis `appforge etat etape construction`. Enregistre : `git add -A`, puis `git commit -m "Retouche planifiée : <titre>"`.
5. Dis en deux lignes ce qui va être fait (une retouche passe en premier, avant la suite du plan). La retouche passe par le développeur et l'évaluateur comme toute tranche.
6. La suite :
   - La personne a dit qu'elle lancerait la construction elle-même, ou plus tard : propose `/plugin-appforge:construire` tel quel, sans numéro de tranche, et arrête-toi.
   - Sinon, demande-lui : « Je la construis maintenant ? » Sur accord (ou si elle a déjà dit « vas-y »), lance, telle quelle :

     ```bash
     appforge passation point --motif modification --fait "Retouche planifiée : <titre>."
     ```

     Puis fais exactement ce que la commande répond, rien de plus (détail : `appforge doc passation`). Si la commande échoue, propose `/plugin-appforge:construire` et arrête-toi.

## 3b. Parcours complet

1. **Impact.** Lance l'agent `plugin-appforge:analyste` au premier plan : « Quel est l'impact de ce changement : <demande> ? Liste les exigences, écrans, données, fonctionnalités et tests touchés, et les risques pour ce qui marche déjà. »
2. **Besoin.** Mets à jour `projet/PRD.md` : nouvelle exigence `E-NN` (priorité, écrans, « vérifiable quand ») ; une exigence remplacée est marquée « (abandonnée) » dans son titre, pas supprimée. Un vrai choix (technique ou de fonctionnement) reçoit une fiche dans `projet/decisions/` puis `appforge plan decisions`.
3. **Écrans.** Si un écran apparaît ou change nettement : mets à jour la maquette (mêmes règles que `/plugin-appforge:maquette` : `appforge doc design`, captures regardées) et fais valider l'écran par la personne **avant** de planifier.
4. **Plan.** Écris `projet/modifs/T-NN.json` avec les nouvelles tranches (`appforge doc decoupage` : verticales, complexité 6 au plus, critères observables), dans un nouveau jalon si le changement mérite d'être essayé à part. Un plan verrouillé ne se réécrit pas : on ajoute. Une tranche existante devenue inutile et pas encore construite se neutralise par `appforge taches bloquer T-NN --raison "remplacée par T-MM"`.
5. `appforge taches ajouter projet/modifs/T-NN.json`, `appforge coherence`, `appforge plan index`. Corrige jusqu'à zéro erreur.
6. **Accord.** Présente sans jargon : ce qui change pour l'utilisateur, ce qui est touché dans l'existant et le risque, le nombre de morceaux, toute dépense. Demande l'accord, en prévenant que la construction démarre après son oui.
   - Refus ou hésitation : `git status` montre ce qui a été écrit ; propose de l'annuler.
7. Sur accord : `appforge etat etape construction`, `git add -A`, `git commit -m "Modification planifiée : <titre>"`. Puis :
   - La personne préfère l'arrière-plan, ou veut lancer la construction plus tard : propose `/plugin-appforge:pilote demarrer` ou `/plugin-appforge:construire`, et arrête-toi.
   - Sinon (dans ta demande d'accord, tu l'as prévenue que la construction démarre après son oui), lance, telle quelle :

     ```bash
     appforge passation point --motif modification --fait "Modification planifiée : <titre>."
     ```

     Puis fais exactement ce que la commande répond, rien de plus (détail : `appforge doc passation`). Si la commande échoue, propose `/plugin-appforge:construire` et arrête-toi.

## Dans tous les cas

- Une envie qui dépasse nettement l'application d'origine (autre public, autre plate-forme) : dis-le franchement et propose un nouveau projet.
- Après construction, les explications sont à rafraîchir : `/plugin-appforge:graphe`.
- Si le changement ne plaît pas : `/plugin-appforge:annuler` revient à la dernière étape validée.
