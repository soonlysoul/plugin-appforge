# Progression de la construction du plugin

> Ce fichier permet à n'importe quelle nouvelle session de reprendre le travail sans rien perdre.

## Chantier en cours : la passation automatique (copie de travail `appforge-passation`)

> Ce dossier est une **copie** du plugin, faite pour ce chantier. L'original (`/home/soon/Documents/plugins/appforge`) et l'essai en cours (`/home/soon/Documents/projets/maintenance-pv`) sont en **lecture seule** ; dans l'essai, seul `ESSAI-PLUGIN.md` se lit. Rien n'est publié ni poussé sans accord demandé juste avant.

**But (demande du 5 décembre 2026).** Le plugin décide lui-même quand repartir d'une mémoire neuve, écrit l'état avant, et reprend sans geste de l'utilisateur, sur tout le parcours (interview, maquette, plan, construction, étapes à essayer, modifications). Si un geste reste inévitable : le dire, et le réduire à une commande courte affichée par le plugin.

**Où on en est (mis à jour à chaque tranche ; heures lues avec `date`).**
- Étape 1 de la demande (lire) : **faite**. Lu : README, ARCHITECTURE, DECISIONS, recherche, les skills creer / maquette / planifier / construire / pilote / reprendre / modifier, `hooks/hooks.json`, `scripts/hooks/`, `pilote.mjs`, `etat.mjs`, et dans le journal de l'essai les rubriques « Où on en est » et « Reprise après /clear ».
- Étape 2 (recherche et essais réels) : **faite** (dernier essai réel de la série à 16 h 38, deux essais de faisabilité ensuite). Faits, sources et huit essais réels : `docs/recherche.md`, section 4. À retenir :
  - aucun programme ne peut vider la conversation à la place de la personne ;
  - un hook de démarrage « à réveil » (`asyncRewake`, code de sortie 2) fait repartir une session neuve sans rien taper, au démarrage comme après `/clear` ;
  - la session réveillée garde son jugement : elle a refusé un texte en forme d'ordre, et a repris 5 fois sur 5 quand le réveil ne donnait que des faits et que la règle de reprise était écrite dans les règles du projet. Ne jamais déguiser le réveil en message de la personne ;
  - un « lanceur » (programme à nous qui ferme `claude` par un signal et le rouvre) change de session sans geste dans le même terminal ;
  - plancher d'une session neuve : environ 27 500 jetons.
- Étape 3 (questions à l'utilisateur, trois au plus, une par message) : **faite**, deux questions posées.
  - Question 1 (lanceur ou non) : réponse de l'utilisateur, mot pour mot : « Avec le lanceur ». Le lanceur sera donc construit ; `/clear` reste le repli quand Claude est ouvert sans lui.
  - Question 2 (avertissement sur `bin/`) : réponse de l'utilisateur, mot pour mot : « 1 ». Donc **on ne touche pas à `bin/`**, et aucun test enregistré n'est modifié. Le critère « la validation stricte passe » est remplacé, avec son accord, par : « la validation stricte ne signale rien d'autre que l'avertissement connu sur `bin` », contrôlé par une commande (`npm run valider`, à écrire en tranche P0). Le déplacement du dossier pourra faire l'objet d'un petit chantier à part, plus tard.
  - Pas de troisième question : le reste relève de la technique ou se décide dans le plan.
- Étape 4 (plan) : **faite.** Plan écrit le 5 décembre à 17 h 36 (voir « Plan du chantier » ci-dessous). **Accord de l'utilisateur, mot pour mot : « oui », reçu le 6 décembre 2026.**
- Étape 5 (construction) : **en cours depuis le 6 décembre 2026, 16 h 00**, sur la branche `passation` de cette copie. L'avancement tranche par tranche est dans la colonne « État » du tableau du plan, et dans « Journal du chantier » juste après.
- Étapes 6 à 8 (essai réel, documents, retour dans l'original) : pas commencées.

**Choix déjà arrêtés pour le plan (à confirmer par l'accord sur le plan).**
- Mécanisme commun à tous les cas : une note de passation écrite dans `projet/` (étape, ce qui vient d'être fait, prochaine action, question en attente), puis un réveil factuel au démarrage de la session neuve. La règle de reprise va dans les règles du projet (`AGENTS.md`), acceptées par la personne.
- Moments de passation : seulement à des points sûrs déclarés par les skills (changement d'étape ; entre deux tranches quand la conversation est lourde). Jamais en cours de tranche, jamais avec une question en attente.
- En arrière-plan : le pilote garde une session neuve par tranche (`claude -p`). `claude --bg` marche mais n'est pas retenu (aperçu de recherche, rien de plus que le pilote).
- Repli honnête : si la session neuve ne reprend pas d'elle-même, elle le dit et un mot suffit.
- Le réveil ne doit pas se déclencher dans une session du pilote (qui reçoit déjà sa consigne).
- Construction sur une branche `passation` de cette copie, un commit local par tranche.

**État de départ relevé (commit `56ca10f`, avant tout changement).**
- `npm test` : vert (104 tests).
- `claude plugin validate . --strict` : **échoue déjà**, avec Claude Code 2.1.337, sur un avertissement que la 2.1.334 ne donnait pas : « bin: claude.ai refuses a plugin with files in its bin/ folder, though Claude Code loads it. To publish there, move the files to another folder and run them by path. » Ce n'est pas dû à ce chantier. Décision de l'utilisateur (question 2) : ne pas toucher à `bin/` ; contrôle équivalent par `npm run valider`.

**Ce que le journal de l'essai montre (travail manuel à supprimer).** Cinq passations à la main : après l'interview, après la maquette, après le plan, après l'essai de l'étape 1, avant la construction de T-45. À chaque fois : l'utilisateur demande « le prompt pour lancer dans une nouvelle session », le point « Où on en est » est réécrit, il tape `/clear`, colle le texte, puis tape la commande du plugin pour l'étape suivante. Le plugin, lui, redonne bien l'état au démarrage, mais chaque skill finit par « ne lance pas la suite toi-même ».

**Garde-fou rencontré (5 décembre, 16 h 33).** Une commande d'essai contenant `rm -rf` sur un dossier temporaire a été bloquée par le garde-fou `guard-destructive` du plugin-orchestrator. Message montré à l'utilisateur. Suppression ni relancée ni contournée : les essais prennent un dossier neuf à chaque fois, sans rien effacer. Règle pour la suite : **aucun `rm -rf`**.

**Prudence relevée pendant les essais.**
- `claude agents --json --all` liste aussi les autres sessions de l'utilisateur : toujours filtrer avec `--cwd <dossier d'essai>`, ne rien lire ni toucher d'autre.
- Les essais lancent de vraies sessions sur l'abonnement : modèle léger quand le modèle n'importe pas, et un serveur tmux à part (`tmux -L passation-essai`), à arrêter à la fin.
- Le plugin « sonde » et les dossiers d'essai sont dans le dossier temporaire de la session, hors de ce dépôt.

## Plan du chantier « passation » (présenté le 5 décembre 2026, accepté le 6 décembre 2026)

### Ce qui sera construit, en bref

- **Une note de passation**, écrite par une commande dans `projet/etat.json` (clé `passation`) et recopiée en clair dans `projet/PROGRESSION.md` : l'étape, ce qui vient d'être fait, la prochaine action, la question en attente s'il y en a une. La prochaine action est calculée par le script depuis l'état du projet : elle reste toujours dans le parcours déjà accepté par la personne.
- **Une décision automatique**, prise par le hook de fin de tour (`Stop`) : passation seulement à un point sûr déclaré par un skill, jamais avec une tranche en cours, un agent au travail ou une question posée ; et seulement si la conversation est assez lourde.
- **Un réveil** : hook de démarrage `asyncRewake`, texte factuel, jamais un ordre, jamais déguisé en message de la personne. La règle de reprise est dans `AGENTS.md` du projet, acceptée une fois par la personne.
- **Un lanceur** : fichier `atelier` posé dans le dossier de chaque application (rien hors du projet). Il ouvre `claude`, le ferme au repos quand une passation est prête, en rouvre un. Il retire les clés payantes de l'environnement, comme le pilote.
- **Repli** : sans lanceur, le plugin affiche `/clear` ; si la session neuve ne reprend pas, elle le dit et un mot suffit.

### Moments de passation

1. Interview validée, avant la maquette.
2. Maquette validée, avant le plan.
3. Plan validé, avant la construction.
4. Étape à essayer prête, avant de la présenter et de demander le verdict.
5. Verdict donné, avant de construire la suite.
6. Modification acceptée, avant de la construire.
7. En pleine construction, entre deux tranches, quand la conversation est lourde.

Jamais : au milieu d'une tranche, pendant qu'une question est posée, pendant qu'un agent travaille, ni quand la conversation est encore légère (dans ce cas l'étape suivante s'enchaîne dans la même session).

### Réglages de départ (modifiables par projet, à remesurer pendant l'essai réel)

- Changement d'étape : passation à partir de 60 000 jetons de conversation.
- En construction : à partir de 150 000 jetons.
- Pas de nouvelle passation sans progrès depuis la précédente ; après 3 passations sans progrès, le plugin arrête d'en faire et le dit ; le lanceur ne relance pas plus de 6 fois par heure.
- Plancher mesuré d'une session neuve dans un projet appforge : 29 666 jetons.

### Reprise au démarrage d'une session

- Ouverte par le lanceur, ou juste après `/clear` : reprise seule.
- Ouverte par `claude` ordinaire : reprise seule si la note a moins de 15 minutes, ou si la suite est seulement une question à poser ; sinon l'état est affiché et un mot suffit.
- Session du pilote, sous-agent, conversation résumée ou reprise d'une ancienne conversation : pas de réveil.

### Tranches (une à la fois, tests d'abord, un commit local par tranche, branche `passation`)

Pour toutes : `npm test` vert et `npm run valider` réussi (la validation stricte ne signale rien d'autre que l'avertissement connu sur `bin`). Aucun test enregistré modifié ni supprimé.

| N° | Tranche | Fini quand… (commande) | État |
|---|---|---|---|
| P0 | **Contrôle de validation** : `npm run valider`, qui lit `claude plugin validate . --strict --json`. | `npm run valider` réussit sur le plugin ; `npm test` prouve qu'il échoue dès qu'un autre avertissement ou une erreur apparaît. | **faite** le 6 décembre |
| P1 | **La note de passation** : `scripts/lib/passation.mjs`, commande `appforge passation` (`point`, `lire`, `reprendre`, `etat`, `annuler`), mesure de la conversation, ligne dans le résumé d'état, trace `projet/journal/passations.jsonl`. | `npm test` : la note contient les quatre informations ; refus en cours de tranche ; seuils ; plafonds ; `reprendre` affiche la procédure de la bonne étape. | **faite** le 6 décembre |
| P2 | **Décider et réveiller** : hook `Stop` (décision, marque de relance ou message `/clear`, enchaînement quand la conversation est légère), hook de démarrage à réveil. | `npm test` : cas « point sûr + conversation lourde », « tranche en cours », « question posée », « agent au travail », « pilote », « note trop vieille », « trois réveils » ; `npm run valider`. | **faite** le 6 décembre |
| P3 | **Le lanceur** `atelier` : `scripts/atelier.mjs`, fichier `atelier` créé dans le projet. | `npm test` avec un faux `claude` : relance sur passation ; pas de relance quand la personne quitte ; plafond ; clés payantes retirées. | **faite** le 6 décembre |
| P4 | **Le parcours enchaîné** : skills `creer`, `maquette`, `planifier`, `construire`, `modifier`, `reprendre`, `pilote`, `statut`, `aide` ; règle de reprise dans `templates/AGENTS.md` ; accord demandé une fois par projet. | `npm test` : chaque skill déclare son point de passation ; plus aucune fin d'étape ne demande de taper la commande suivante ; les six évaluations existantes réussissent toujours (`claude plugin eval . --no-publish`, consomme de l'usage). | **faite** le 6 décembre |
| P5 | **Avec le reste** : pilote (sessions marquées, note écrite à ses arrêts), limite d'usage, compteurs de la boucle conservés d'une session à l'autre, plan verrouillé, garde-fichiers, évaluateur. | `npm test` : les tests existants du pilote passent sans modification ; nouveaux tests d'interaction. | **faite** le 6 décembre |
| P6 | **Essai réel** dans un dossier neuf, par le lanceur : petit projet avec au moins un changement d'étape et une passation en pleine construction, sans geste de passation. Seuils abaissés pour ce petit projet (dit à l'utilisateur). Je joue la personne pour les réponses aux questions seulement. | `node tests/reel/preuve.mjs <dossier>` : pour chaque passation, note écrite avant la fin de l'ancienne session, session neuve différente, première commande = `appforge passation reprendre`, aucun message de la personne entre les deux. | à faire |
| P7 | **Documents** : ARCHITECTURE, DECISIONS, CHANGELOG, README (« Ce qui reste à confirmer en vrai »), version 0.2.0 dans cette copie seulement. | `npm test`, `npm run valider`. | à faire |
| P8 | **Retour dans l'original** : explication seulement. Le geste attend la fin de l'essai en cours, ou l'accord de l'utilisateur. | — | à faire |

### Journal du chantier

- 2026-12-05 — Lecture du plugin et du journal de l'essai ; recherche documentaire ; dix essais réels (`docs/recherche.md`, section 4) ; deux questions posées ; plan présenté.
- 2026-12-06, 16 h 00 — Accord reçu (« oui »). Branche `passation` créée. Premier commit : recherche, questions et plan (documents seulement).
- 2026-12-06 — **P0 faite.** `tests/valider.mjs` (commande `npm run valider`) et `tests/valider.test.mjs` (7 tests). `npm test` : 111 tests verts. `npm run valider` : réussi, un seul avertissement, celui de `bin`.
- 2026-12-06 — **P1 faite.** `scripts/lib/passation.mjs`, `scripts/passation.mjs` (commande `appforge passation point|reprendre|lire|etat|mesure|accord|annuler`), ligne « Passation en attente » dans `appforge etat resume`, trace `projet/journal/passations.jsonl`, `tests/passation.test.mjs` (35 tests). `npm test` : 146 tests verts. `npm run valider` : réussi. Choix techniques notés : Q-38 et Q-39 de `docs/QUESTIONS.md`. **Prochaine tranche : P2** (hook de fin de tour qui pose la marque de relance pour le lanceur ; hook de démarrage qui note la session dans `projet/journal/session.json` et réveille la session neuve). À vérifier pour de vrai en P2 : la valeur de `CLAUDE_CODE_ENTRYPOINT` vue par un hook en session ordinaire et en `claude -p`, pour ne pas réveiller une session `-p`.
- 2026-12-06 — **P2 faite.** Hook de démarrage : note la session dans `projet/journal/session.json`. Nouveau hook de démarrage « à réveil » `scripts/hooks/reveil.mjs` (`asyncRewake`, limité à `startup|clear`). Hook de fin de tour : pose `projet/journal/relance.json` pour le lanceur quand une note attend et que la session est au repos ; ne relance pas la boucle dans ce cas. Nouveau hook `SessionEnd` qui trace la fin de session. `tests/passation-hooks.test.mjs` (19 tests). `npm test` : 165 tests verts. `npm run valider` : réussi. Trois essais réels notés (`docs/recherche.md`, 4.8). **Pas encore vu pour de vrai** : le réveil par le vrai hook du plugin, parce que la règle de reprise n'est pas encore dans `AGENTS.md` (tranche P4). **Prochaine tranche : P3**, le lanceur (`scripts/atelier.mjs`, fichier `atelier` dans le projet) ; il lit et efface `projet/journal/relance.json`, puis ferme `claude` par SIGTERM et en rouvre un.
- 2026-12-06 — **P3 faite.** `scripts/atelier.mjs` (le lanceur), fichier `./atelier` créé dans le projet par `appforge passation accord oui` et remis à jour par le hook de démarrage (hors git par `.git/info/exclude`, et `/atelier` ajouté au modèle de `.gitignore`), plafond de 6 passations par heure côté décision et côté lanceur. `tests/atelier.test.mjs` (15 tests) et `tests/faux-claude-atelier.mjs`. `npm test` : 180 tests verts. `npm run valider` : réussi. **Garde-fou rencontré** : `secret-scan` (plugin-orchestrator) a bloqué le premier commit, à cause d'une fausse clé de test qui commençait par « sk- ». Message montré à l'utilisateur, qui a choisi : changer la fausse valeur (fait : `fausse-cle-de-test`). Règle pour la suite : aucune fausse clé ressemblant à une vraie dans les tests. **Limite à dire à l'utilisateur dans le bilan (à ne pas oublier)** : pour un projet tout neuf, le fichier `./atelier` n'existe qu'après l'accord donné pendant la première conversation ; la toute première passation se fait donc par `/clear`. Une commande installée une fois hors du projet supprimerait ce cas : à proposer, pas à faire sans accord. **Prochaine tranche : P4**, les skills (`creer`, `maquette`, `planifier`, `construire`, `modifier`, `reprendre`, `pilote`, `statut`, `aide`), la règle de reprise dans `templates/AGENTS.md` et son ajout aux projets existants, les autorisations dont la session neuve a besoin avant le plan.
- 2026-12-06 — **P4 faite.** Skills modifiés : `creer`, `maquette`, `planifier`, `construire`, `modifier` (chaque fin d'étape lance `appforge passation point …` et fait ce que la commande répond), `reprendre` (une passation en attente se reprend seule ; une coupure se propose, comme avant), `aide`. Nouvelle fiche `references/passation.md` (`appforge doc passation`). Règle de reprise : rubrique « Passation » d'`AGENTS.md`, posée par `appforge passation accord oui`, remise par le hook de démarrage, retirée par `accord non` ; avant le plan, `AGENTS.md` est provisoire et `appforge etat modele AGENTS.md` le remplace par le modèle complet. Autorisations ajoutées à l'accord (jamais plus que le réglage complet du plan) : Q-41. `tests/passation-parcours.test.mjs` (12 tests). `npm test` : 192 tests verts. `npm run valider` : réussi. Les six scénarios `claude plugin eval` : 6 sur 6 à 1,00 (une passe, sans bras de comparaison, **sans publication** : `--no-publish`), 1,02 $ d'équivalent, sur une copie du plugin. **Attention pour la suite** : sans `--no-publish`, cette commande envoie son rapport sur claude.ai ; toujours mettre `--no-publish`. **Prochaine tranche : P5** (pilote marqué `APPFORGE_PILOTE=1` et note écrite à ses arrêts ; note écrite quand une limite d'usage coupe une construction ; compteurs de la boucle gardés d'une session à l'autre ; plan modifié à la main ; retour en arrière).
- 2026-12-06 — **P5 faite.** Pilote : ses sessions portent `APPFORGE_PILOTE=1` (jamais réveillées, jamais de passation) ; à son démarrage, une note en attente est abandonnée ; quand il s'arrête parce que la personne est attendue (étape à essayer, action de la personne, blocage) et que l'accord est donné, il laisse une note, et la prochaine conversation présente la suite seule. Limite d'usage qui coupe une construction : une note est écrite (`stop-failure.mjs`). Boucle : après une passation, `appforge etat boucle demarrer` la reprend sans remettre ses compteurs à zéro. Plan modifié à la main : `point` refusé, `reprendre` le signale. Retour en arrière (`annuler`) : la note en attente est abandonnée. `tests/passation-reste.test.mjs` (12 tests). `npm test` : 204 tests verts. `npm run valider` : réussi. **Aucun fichier de test existant n'a été modifié.** Seule retouche à un fichier d'aide aux tests : `tests/faux-claude.mjs` note deux variables de plus dans son journal (ajout, les tests existants du pilote passent tels quels) — à dire à l'utilisateur dans le bilan. **Prochaine tranche : P6**, l'essai réel dans un dossier neuf, par le lanceur, dans un terminal à part (`tmux -L passation-essai`). À écrire d'abord : `tests/reel/preuve.mjs`, qui lit `projet/journal/passations.jsonl` et les enregistrements des sessions.
- 2026-12-06 — **P6 en cours (essai réel).** Fait : `tests/reel/preuve.mjs` (la commande de preuve) et ses tests (commit `0ca4694`). **Répétition** dans `/tmp/claude-1000/s/130359708738/scratchpad/essai-14` (modèle léger, lanceur, bac à sable allumé, seuils à 1 000) : passation réussie de bout en bout avec les vrais hooks du plugin — note écrite à 16 h 44 min 44 s, session fermée par le lanceur à 16 h 44 min 46 s, session neuve réveillée à 16 h 44 min 48 s, reprise à 16 h 45 min 23 s. Deux leçons, corrigées (commit `879bc79`) : la session neuve vérifiait d'abord les fichiers à la main, et coupait la réponse de `appforge passation reprendre` ; la commande fait maintenant ces contrôles elle-même et se relance sans dégât. Mesure : une session neuve pèse environ 35 000 jetons dans ce cadre (et non 29 666). **Grand essai lancé** dans `/tmp/claude-1000/s/130359708738/scratchpad/essai-reel` (dossier neuf), modèle par défaut du poste, ouvert par le lanceur (`node scripts/atelier.mjs <dossier> --plugin-dir <cette copie> --disallowedTools mcp__claude-artifacts`, pour qu'aucune page ne soit publiée en ligne pendant l'essai), dans le terminal à part `tmux -L passation-essai`. Outils de pilotage : `/tmp/claude-1000/s/130359708738/scratchpad/t/` (`ouvrir.sh`, `tour.sh`, `dire.mjs`, `cout.mjs`). Seuils baissés pour l'essai, à écrire dès que le projet existe : 45 000 au changement d'étape, 50 000 en construction. Idée jouée : un compteur de verres d'eau, le plus simple possible. Si cette conversation est coupée : regarder l'écran avec `tmux -L passation-essai capture-pane -p -t e1`, et la trace dans `projet/journal/passations.jsonl` du dossier d'essai.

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
