# Progression de la construction du plugin

> Ce fichier permet à n'importe quelle nouvelle session de reprendre le travail sans rien perdre.

## État actuel
- **Phase en cours : 3 — Construction du plugin. Accord de l'utilisateur donné le 2026-12-03 (« Je valide »).**
- Tranches terminées : **T0**, **T1**, **T2**, **T3**, **T4**, **T5**, **T6**, **T7**, **T8**, **T9**, **T10**, **T13**.
- **T14 presque terminée** (2026-12-03) : le dépôt public `soonlysoul/plugin-appforge` existe, le code et l'étiquette `plugin-appforge--v0.1.0` y sont. L'ajout à la marketplace `soon` attend dans la demande de fusion n° 9 du dépôt `soonlysoul/claude-plugins`.
- Prochaine étape : **l'utilisateur fusionne lui-même la demande n° 9** (Claude ne fusionne pas). Ensuite : `claude plugin marketplace update soon` puis `claude plugin install plugin-appforge@soon --scope user` pour vérifier l'installation réelle. Reste aussi à essayer en vrai ce que liste le README (« Ce qui reste à confirmer en vrai »), et à relancer les 6 évaluations.
- **Nom du plugin : `plugin-appforge`** (voir Q-25). Les commandes s'écrivent `/plugin-appforge:…` ; les entrées anciennes du journal gardent `/appforge:…`.

## Journal
### 2026-12-02 — session 1
- Dossier de travail créé : `/home/user/plugin` (nom provisoire, le nom du plugin sera choisi à l'interview).
- Environnement : Claude Code 2.1.334, Node 22, git, gh, tmux, jq présents ; `notify-send` absent (conteneur cloud).
- 5 recherches lancées en parallèle, notes brutes dans `docs/notes/01..05-*.md`.
- Phase 0 terminée : synthèse dans `docs/recherche.md`.
- Interview série 1 : nom du plugin = `appforge` ; commandes en français sans accents ; web = Next.js + SQLite locale ; mobile (et web+mobile) = Expo, une seule app.
- Interview série 2 : jalons = par étape utilisable (2 à 4, validés avec le plan) ; permissions = tout dans le projet, en bac à sable (bubblewrap + socat) ; tests = parcours enregistré + logique + évaluateur ; échecs = 3 essais puis contournement (BLOCAGES.md), arrêt si aucune tranche indépendante.
- Interview série 3 : secrets = .env rempli par l'utilisateur, illisible par Claude, services simulés en attendant ; graphe = carte en colonnes + vue liste ; langue = documents en français, langue de l'app demandée ; documents = l'utilisateur demande d'AJOUTER un PRD, un fichier par phase et le plan, et de chercher la meilleure combinaison (à proposer).
- Reste à demander (série 4) : pilote automatique (rythme, notifications, arrêt), licence, validation de la combinaison de documents ; puis récapitulatif.
- Interview série 4 : documents = BRIEF + PRD (exigences numérotées) + PLAN court + phases/jalon-N.md détaillé juste avant construction ; pilote = jusqu'au prochain jalon, attente réinitialisation + 2 min, 20 sessions max, arrêt si 3 sessions sans progrès (réglable) ; notifications = l'utilisateur veut des journaux par Telegram ; licence = Apache 2.0.
- Reste : préciser Telegram, récapitulatif à valider.
- Interview série 5 : Telegram = message court par tranche + message détaillé aux événements (jalon, blocage, limite, reprise, fin) ; Telegram seulement (pas de notify-send), sans bot tout reste dans le journal ; clé du bot dans ~/.config/appforge/telegram.env (hors projet, lue par le script seul) ; docs/comprendre = 6 documents courts, mis à jour à chaque jalon.
- Reste : validation du récapitulatif, puis Phase 2.
- Récapitulatif validé avec une correction : licence MIT (et non Apache 2.0). Analyse « sous-agent par tranche » demandée → D-12 dans docs/DECISIONS.md.
- Phase 2 écrite : docs/ARCHITECTURE.md, docs/PLAN.md, docs/DECISIONS.md. Écart signalé : D-09 (pas de serveur MCP démarré d'office par le plugin).
- 2026-12-03 : analyses demandées (escalade effort/modèle, fichiers .md supplémentaires) → D-31 à D-39 ; ARCHITECTURE et PLAN mis à jour. Toujours en attente de l'accord.

### 2026-12-03 — session 2
- Accord donné sur l'architecture (D-01 à D-39). Phase 3 démarrée, T0 pas encore commencée.
- Faits utiles relevés juste avant T0 :
  - `claude -p` fonctionne dans ce conteneur (environ 0,20 $ par appel minimal) : les essais réels sont possibles mais à doser.
  - `bwrap` et `socat` sont absents ici : le bac à sable ne peut pas être testé en vrai (ne rien installer hors projet sans accord).
  - Un dossier `bin/` de plugin est ajouté au PATH du terminal de Claude : y mettre un lanceur `appforge` (les chemins `${CLAUDE_PLUGIN_ROOT}` changent à chaque mise à jour et ne sont pas des variables d'environnement dans le terminal de Claude).
  - Formats exacts (plugin.json, hooks.json en forme « exec » avec `args`, marketplace `source: "./"`, evals) : `docs/notes/01-claude-code-plugins.md` sections 1.3, 2.1, 7.
- Règles de la mission à respecter : français simple avec l'utilisateur ; un commit par tranche ; décisions non critiques notées dans `docs/QUESTIONS.md` ; demander avant de créer le dépôt GitHub, avant chaque push et avant toute installation hors du projet.

### 2026-12-03 — session 3
- **T0 terminée** : `plugin.json`, `marketplace.json`, lanceur `bin/appforge`, skill `aide`. `claude plugin validate . --strict` passe ; `/appforge:aide` répond en `claude -p --plugin-dir` (0,21 $). Choix notés Q-01 à Q-03 dans `docs/QUESTIONS.md`.
- **T1 terminée** : `scripts/lib`, `etat.mjs`, `taches.mjs` (statuts, preuve, escalade, jalons), modèles `templates/projet/`, hooks SessionStart et PreCompact, skill `statut`. 29 tests verts (`npm test`). Essais réels : une session neuve reçoit le résumé d'état ; `/appforge:statut` répond sans demande de permission (grâce à `allowed-tools`).
- **T2 terminée** : `verifier-env.sh` (contrôle en lecture seule, conseils par système), `serveur.sh` (port libre, test de santé, arrêt du groupe de processus, portable macOS), `maquette-serveur.mjs`, skill `verifier-environnement`. 34 tests verts. Constat ici : `bwrap` et `socat` absents, Chromium présent dans `/opt/pw-browsers`.
- **T3 terminée** : skill `creer` + fiches `terrain`, `profils`, `documents`, `stacks` ; `plan.mjs` (index des décisions et du plan), `lib/prd.mjs`, `doc.mjs`, agent `analyste`. 40 tests verts. Essai réel (projet d'essai « liste de courses », dans le scratchpad `courses/`) : questions une à une, réponses enregistrées dans `etat.json`, session neuve qui reprend à la bonne question, BRIEF + PRD (14 exigences E-01…E-14, forme vérifiée par `appforge plan exigences`) + 3 fiches de décision, validation → étape maquette + commit. Coût de l'essai : environ 2,5 $. Défauts trouvés et corrigés : fiches du plugin illisibles directement (→ `appforge doc`), permissions redemandées après le premier message (→ réglages minimaux à l'init).
- **T4 terminée** : skill `maquette`, fiche `design`, gabarit `templates/projet/maquette/` (`index.html`, `tokens.css`, `cadre.css`/`cadre.js` : cadre de téléphone, navigation, outil de remarques à recopier), `design.mjs` (tokens.json, module TS, contrôle token inconnu / couleur en dur, page autonome), `capture.mjs` (captures ordinateur + mobile avec le Playwright du projet ou de la machine, erreurs de console). Essai réel sur « liste de courses » : 9 écrans (états compris), 18 captures, `DESIGN.md`, tokens cohérents, validation → étape plan + commit. Coût : environ 2,2 $.
- **T5 terminée** : plan — skill planifier, contrôles de cohérence, réglages d'autorisations. Essai réel : plan de 16 tranches en 3 jalons écrit, contrôlé, validé et verrouillé (2 tours, 4 refus de commandes enchaînées, sans conséquence). Pièces de T6 déjà écrites dans le même commit (78 tests).
- **T6 terminée** : boucle de construction — skill construire, agents développeur / renfort / évaluateur, relance automatique bornée (hook Stop), garde-fichiers (hook PreToolUse), mutants, contrôle d'architecture, avec-serveur. Essai réel sur « courses » : T-01 construite, évaluée (rapport détaillé, 8 captures) et validée du premier coup ; défaut trouvé et corrigé : la relance comptait à tort les pauses pendant qu'un agent travaillait.
- **T7 terminée** : pilote et reprise — pilote.mjs (une session par tranche, attente et reprise après limite, arrêt au jalon / blocage / crédits payants / 3 sessions sans progrès), limite.mjs (3 signaux), telegram.mjs, hook StopFailure, skills pilote et reprendre. Testé avec un faux claude et un faux serveur Telegram (12 tests) ; essai avec le vrai claude prévu en T11.
- **T8 terminée** : comprendre — graphe.mjs (carte produite depuis le code, textes depuis les fiches), page autonome vérifiée au navigateur (0 erreur console, clic → explication, demande de changement, vue liste, recherche), agent rédacteur, skills graphe et expliquer, 6 modèles de documents.
- **T9 terminée** : modifier et annuler — skill modifier (voie rapide / parcours complet), annuler.mjs (aperçu de ce qui serait défait, retour au point validé avec étiquette de secours), jalon enregistré avant étiquetage.
- **T10 terminée** : publier et importer — skills publier (arrêts obligatoires avant compte, dépense, envoi) et importer ; fiche publication. Essai réel d'importer sur un petit projet existant : analyse juste, mode « accompagné » annoncé, 3 questions posées. Aussi : évaluations (6 cas), README, licence, journal des versions, icône.
- **T13 terminée** : évaluations — 6 cas (`creer`, `statut`, `reprendre`, `modifier` ×2, `expliquer`) exécutés avec `claude plugin eval` après installation du bac à sable (accord de l'utilisateur) : 6/6 à 1,00. Défaut trouvé et corrigé : la commande `appforge` n'était pas trouvée dans certains environnements → le hook de démarrage l'ajoute au PATH.
- **Routeur de modèle et d'effort** (demandé le 2026-12-03) : table de règles `scripts/lib/routeur.mjs`, commande `appforge routeur`, trois profils (économe, équilibré, qualité), branché sur `taches suivante`, le pilote et les skills construire / planifier / graphe.
- **T11 / T12 — essais réels, bilan honnête.**
  - Web (« courses », Next.js) : entretien, maquette, plan (16 tranches), construction de T-01 dans la conversation, puis pilote automatique avec le vrai claude : T-02 (refusée une fois par l'évaluateur, à juste titre, puis validée), retouche T-17 et T-03 validées du premier coup. Coût par tranche : environ 28 $ avec le modèle le plus puissant, environ 2 à 2,5 $ avec le modèle fort ordinaire. Aussi essayés : importer, graphe, modifier. Les 6 évaluations automatiques réussissent.
  - Mobile (« verres d'eau », Expo) : entretien (1 $), maquette (2 $), plan de 10 tranches verrouillé. Défaut trouvé et corrigé : avec le bac à sable actif, une ancienne règle empêchait le plugin de verrouiller son propre plan.
  - **Non testé en vrai** (repris dans le README, section « Ce qui reste à confirmer en vrai ») : la construction du socle Expo (sur cette machine, le bac à sable ne joint pas le site des paquets, et sa désactivation m'a été refusée — le pilote a correctement classé cela en blocage d'environnement) ; un jalon complet de bout en bout (coût) ; `annuler` et `publier` (seulement par tests automatiques).

### 2026-12-03 — session 4
- Le projet a changé de machine : il est maintenant sur l'ordinateur de l'utilisateur (NixOS). Node 22, git, gh, `bwrap`, `socat` et `claude` y sont présents. Les deux fichiers `appforge-sauvegarde.*` sont des copies de transfert, ignorées par git.
- Contrôles refaits ici avant publication : 104 tests verts (`npm test`) ; `claude plugin validate . --strict` passe ; aucun secret, aucune adresse personnelle ni chemin personnel dans les fichiers suivis.
- README : ajout de la section « Ce qui reste à confirmer en vrai » (promise par le plan, elle manquait).
- GitHub : `gh` est connecté et le nom `appforge` est libre sur le compte. **Rien n'est créé ni envoyé tant que l'accord n'est pas donné.**
- Réponse de l'utilisateur : public, sur la marketplace de Soon, nom `plugin-appforge`, envoi du code accepté.
- Renommage fait : `plugin.json` et `marketplace.json` (nom, adresse du dépôt), préfixe des commandes et des agents dans 44 fichiers, README (installation par la marketplace `soon`). Vérifié : 104 tests verts, validation stricte, et `/plugin-appforge:aide` répond en vrai (`claude -p --plugin-dir`, 0,25 $). Les 6 évaluations n'ont pas été relancées après le renommage.
- Publication faite avec l'accord de l'utilisateur : dépôt `soonlysoul/plugin-appforge` créé en public, branche `main` envoyée, étiquette `plugin-appforge--v0.1.0` créée et envoyée par `claude plugin tag --push` (même usage que les autres plugins de la marketplace). Avant l'envoi : recherche de secrets dans tout l'historique, rien trouvé.
- Marketplace : branche `add-plugin-appforge` et demande de fusion n° 9 sur `soonlysoul/claude-plugins` (entrée dans `marketplace.json`, tableau, ligne d'installation et prérequis dans le README). Le catalogue modifié passe `claude plugin validate .`. **Non fusionnée** : c'est à l'utilisateur de le faire.
- Usage à retenir pour les prochaines versions : changer `version` dans `plugin.json`, compléter le CHANGELOG, puis `claude plugin tag --push`. Le catalogue ne répète pas la version ; il n'est à modifier que si la description change.
- Ce commit du journal n'est pas encore envoyé : demander avant de pousser.
