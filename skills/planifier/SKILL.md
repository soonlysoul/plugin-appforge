---
name: planifier
description: Découpe la construction d'une application appforge en jalons (étapes à essayer) et en tranches vérifiables, contrôle la cohérence avec les exigences et la maquette, règle les autorisations du projet et fait valider le plan avant de le verrouiller.
disable-model-invocation: true
allowed-tools: Bash(appforge *), Bash(git add *), Bash(git commit *), Bash(git status*), Read, Write, Edit
---

# Planifier : du besoin validé au plan verrouillé

Ton : tutoiement, français simple, pas de jargon sans explication.

C'est la **dernière grande décision** demandée à la personne. Après son accord, la construction avance seule et ne s'arrête qu'aux étapes à essayer, aux vrais blocages et aux limites d'usage. Le plan doit donc être juste, lisible par quelqu'un qui ne code pas, et vérifiable mécaniquement.

Les fiches du plugin se lisent avec `appforge doc <nom>`, une commande à la fois.

## 1. Où en est-on ?

`appforge etat resume`.

- Interview ou maquette non terminée → renvoie vers `/plugin-appforge:creer` ou `/plugin-appforge:maquette`.
- Plan déjà verrouillé → dis-le ; un changement passe par `/plugin-appforge:modifier`. Arrête-toi.
- `projet/taches.json` contient déjà des tranches non verrouillées → reprends à l'étape 4 (contrôles) au lieu de tout réécrire.

## 2. Lire

`projet/BRIEF.md`, `projet/PRD.md`, `projet/DESIGN.md`, `projet/decisions/`, `projet/QUESTIONS.md`, la liste des écrans de la maquette (`appforge etat lire maquette.ecrans`), puis `appforge doc decoupage` (comment découper) et la fiche de la stack (`appforge doc nextjs-sqlite` ou `appforge doc expo`, selon `appforge etat lire stack`).

## 3. Écrire le plan

1. **Jalons** : 2 à 4 étapes dont chacune donne quelque chose de réellement utilisable à essayer. Le premier jalon contient le cœur du besoin.
2. **Tranches** : écris `projet/taches.json` en suivant la fiche `decoupage` (champs, tailles, preuves). Toutes les tranches de tous les jalons y figurent dès maintenant, avec leurs critères d'acceptation.
3. `projet/PLAN.md` (`appforge etat modele PLAN.md`) : un paragraphe par jalon, en langage simple — ce que la personne pourra essayer à la fin.
4. `projet/phases/jalon-1-<nom>.md` (`appforge etat modele phases/jalon-modele.md` montre la trame ; supprime ensuite ce modèle du projet) : le détail des tranches du **premier jalon seulement**. Les jalons suivants seront détaillés juste avant leur construction, après les retours.
5. Fichiers du projet, s'ils n'existent pas : `appforge etat modele AGENTS.md`, `CLAUDE.md`, `CONVENTIONS.md`, `gitignore`, `env.example` — puis remplis `AGENTS.md` (nom, phrase de présentation, langue, commandes de la fiche de stack) et `projet/CONVENTIONS.md` (règles de code, pièges connus et grille de revue recopiés de la fiche de stack).

## 4. Contrôler

```bash
appforge taches verifier
appforge coherence
appforge plan index
```

Corrige jusqu'à ce que `verifier` et `coherence` ne signalent plus d'erreur. Traite chaque « point d'attention » : corrige-le, ou assume-le en une ligne dans `projet/QUESTIONS.md` (« À valider »). `plan index` écrit le tableau et le graphe des dépendances dans `PLAN.md`.

## 5. Autorisations du projet

Lance `appforge reglages apercu` et explique, sans jargon, ce que tu proposes :

- « Pour construire sans te demander la permission à chaque commande, je règle le projet ainsi : je peux tout faire **dans le dossier de l'application** ; je ne lis jamais ton fichier de secrets ; envoyer quoi que ce soit sur internet (publication) te sera toujours demandé. »
- Bac à sable disponible : « Les commandes tournent enfermées dans ce dossier : c'est la vraie barrière. »
- Bac à sable indisponible : dis-le clairement, dis ce que cela change (« je te demanderai plus souvent la permission, et la protection repose sur des listes de commandes, moins solides ») et propose `/plugin-appforge:verifier-environnement` pour l'installer. Ne l'installe pas toi-même.

Sur accord : `appforge reglages appliquer` (ajoute `--domaines a.com,b.com` si la fiche de stack ou une tranche demande d'autres sites). Dis que ces réglages s'appliquent à la prochaine session ouverte dans le dossier.

## 6. Faire valider le plan

Présente en langage simple, sans faire lire les fichiers :

- chaque jalon : son nom, ce qu'on pourra essayer à la fin, le nombre de tranches ;
- ce qui demandera la personne en cours de route (tranches de type `humain`, dépenses éventuelles avec leur montant) ;
- ce qui est reporté (exigences « plus tard ») ;
- trois questions seulement :
  1. « Ce découpage te convient ? » Préviens-la dans la même question : si elle dit oui, la suite démarre toute seule, c'est-à-dire la construction, dans cette conversation, jusqu'à la première étape à essayer. Ajoute qu'elle peut préférer l'arrière-plan (le pilote automatique, qui travaille même en son absence) : il suffit qu'elle le dise.
  2. « Si un morceau résiste après deux essais, puis-je utiliser pour le troisième le modèle le plus puissant de ton abonnement ? Il consomme ton quota plus vite. » → `appforge etat ecrire plan.meilleur_modele_autorise true` ou `false`.

  3. « Quel rythme de consommation ? **Équilibré** (conseillé : un modèle plus léger pour les petits morceaux, un modèle fort pour les gros et pour le contrôle), **économe** (plus lent à réussir parfois, consomme moins) ou **qualité maximale** (toujours le modèle de cette conversation). » → `appforge routeur profil equilibre`, `econome` ou `qualite`. Sans avis : équilibré.

Corrections demandées : modifie `taches.json`, refais l'étape 4, représente ce qui a changé.

## 7. Verrouiller

Sur accord explicite :

```bash
appforge taches verrouiller
appforge etat ecrire plan.verrouille true
appforge etat etape construction
appforge plan index
git add -A
git commit -m "Plan validé et verrouillé"
```

Puis, selon ce que la personne a choisi :

- **Elle préfère l'arrière-plan**, ou veut s'arrêter là pour aujourd'hui : explique en deux lignes que `/plugin-appforge:pilote demarrer` construit en arrière-plan, même en son absence, et reprend tout seul après une limite d'usage ; que `/plugin-appforge:statut` dit où on en est à tout moment. Arrête-toi.
- **Sinon**, lance, telle quelle :

```bash
appforge passation point --motif etape --fait "Plan validé et verrouillé."
```

Et fais exactement ce que la commande répond, rien de plus : elle décide si la construction démarre dans cette conversation, dans une conversation neuve, ou si elle est seulement proposée (détail : `appforge doc passation`). Si la commande échoue, dis que la suite est `/plugin-appforge:construire` et arrête-toi.
