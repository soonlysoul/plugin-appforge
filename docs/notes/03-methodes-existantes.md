# 03 — Méthodes existantes : ce qu'on reprend, ce qu'on évite

> Recherche vérifiée sur les sources vivantes le **2026-12-02** (clones `--depth 1` + lecture web).
> Aucune ligne de code n'est copiée : on extrait des IDÉES. Les formats cités (noms de fichiers,
> champs, structure de prompts) sont décrits pour s'en inspirer, pas pour les reproduire tels quels.
>
> Cible du plugin : des **non-développeurs**, parcours « idée → longue interview + maquette HTML →
> Claude construit seul, tranche par tranche, ne s'arrête qu'aux jalons ».

## Commits / versions observés

| Source | Version / commit observé | Date dernier commit |
|---|---|---|
| github/spec-kit | 1.4.7 publiée le 2026-12-02 (`pyproject` 1.4.8.dev0), commit `e43b531` | 2026-12-02 |
| bmad-code-org/BMAD-METHOD | **v7.1.0** (2026-11-30), commit `6f79ae3` | 2026-11-30 |
| obra/superpowers | **v7.0.2** (2026-11-03), commit `22f0b46` | 2026-11-03 |
| eyaltoledano/claude-task-master | `task-master-ai` **0.43.1**, commit `c0c98d3` | **2026-04-23** (plus de 7 mois sans commit) |
| anthropics/claude-plugins-official | commit `9555ab2`, 316 entrées dans marketplace.json | 2026-12-01 |
| anthropics/claude-code | commit `cd0d917` ; `plugins/` ne contient plus qu'un README | 2026-12-02 |
| anthropics/claude-quickstarts | commit `4a4224b` | 2026-11-06 |
| Article « Effective harnesses… » | publié 2025-11-26 (Justin Young) | — |
| Article « Harness design… » | publié 2026-03-24 (Prithvi Rajasekaran, Labs) | — |
| ghuntley.com/ralph | publié 2025-07-14 | — |

---

## 1. GitHub Spec Kit

Source : https://github.com/github/spec-kit (templates dans `templates/` et `templates/commands/`).

**Ce que c'est.** Une boîte à outils « Spec-Driven Development » : un CLI Python (`uv tool install specify-cli`,
puis `specify init <projet> --integration <agent>`) qui installe dans le projet des commandes slash
`/speckit.*` et des gabarits Markdown. Multi-agents (Claude, Copilot, etc.). Depuis la 1.x il y a en plus
un écosystème de **presets**, **extensions**, **workflows** et **bundles** avec catalogues communautaires.

**Mécanisme, concrètement.**
- Chaîne de commandes : `constitution` → `specify` → (`clarify`) → `plan` → `tasks` → (`analyze`) → `implement`
  → (`converge`, nouveau) ; `checklist` en transversal. Fichiers de commandes : 170 à 380 lignes chacun
  (≈ 2 370 lignes de prompts pour 9 commandes + ≈ 590 lignes de gabarits).
- Chaque commande a un frontmatter avec `description`, des `handoffs` (boutons « étape suivante » : label +
  agent cible + prompt pré-rempli) et des `scripts` (variantes sh / PowerShell / Python).
  Corps identique partout : « User Input ($ARGUMENTS) » → « Pre-Execution Checks » → « Outline / Execution
  Steps » → « Mandatory Post-Execution Hooks » → « Completion Report » → « Done When ».
- **Constitution** (`/memory/constitution.md`) : gabarit à 5 principes nommés + 2 sections libres + « Governance ».
  Elle est « non négociable » : `plan-template.md` contient une section **Constitution Check**, et `analyze`
  classe toute violation d'un principe MUST en CRITICAL.
- **spec.md** (gabarit) : « User Scenarios & Testing » (user stories **priorisées P1/P2/P3**, chacune
  testable indépendamment), « Edge Cases », « Functional Requirements » (FR-001…), « Key Entities »,
  « Success Criteria / Measurable Outcomes » (SC-001…), « Assumptions ». Le spec parle du QUOI/POURQUOI,
  jamais de la technique.
- **Marqueurs `[NEEDS CLARIFICATION: question]`** : `specify` a le droit d'en poser **3 maximum** ; pour le
  reste il fait une hypothèse raisonnable et la consigne dans « Assumptions ». Il génère aussi une checklist
  de qualité du spec (`checklists/requirements.md`) et se relit lui-même (max 3 itérations).
- **clarify** : balaie le spec selon une taxonomie de catégories (périmètre, données, UX, non-fonctionnel,
  intégrations, cas limites, contraintes, terminologie, signaux de fin, placeholders), classe chaque
  catégorie Clear / Partial / Missing, puis pose **5 questions maximum, UNE à la fois**, choisies par
  (Impact × Incertitude). Chaque question : une vraie phrase interrogative, une ligne « pourquoi c'est
  important », une **option recommandée** mise en avant puis un tableau d'options (2 à 5) ou une réponse
  courte (≤ 5 mots). Les réponses sont réintégrées dans le spec au fil de l'eau. Règle explicite : « un
  lecteur qui ne connaît pas Spec Kit doit pouvoir répondre ».
- **plan.md** : Summary, Technical Context, Constitution Check, Project Structure (3 options : projet simple /
  web front+back / mobile+API), Complexity Tracking (justifier chaque écart de complexité).
- **tasks.md** : IDs `T001…`, marqueur `[P]` (parallélisable : fichiers différents, pas de dépendance),
  étiquette `[US1]` (user story d'origine), chemin de fichier exact dans chaque tâche. Phases : Setup →
  Foundational (bloquant) → une phase par user story (dans l'ordre des priorités, chacune livrable et
  testable seule = MVP incrémental) → Polish.
- **analyze** (l'étape de cohérence) : **strictement en lecture seule**, à lancer après `tasks`. Six passes :
  A duplication, B ambiguïté (adjectifs vagues « rapide, intuitif, robuste » sans mesure ; placeholders
  TODO/???), C sous-spécification, D alignement constitution, E trous de couverture (exigence sans tâche,
  tâche sans exigence), F incohérences (dérive terminologique, entités absentes, ordre des tâches,
  exigences contradictoires). Sévérités CRITICAL/HIGH/MEDIUM/LOW, max 50 constats, rapport en tableau
  (ID, catégorie, sévérité, emplacement, résumé, recommandation) + **tableau de couverture
  exigence → tâches** + métriques (% de couverture). Propose une remédiation mais n'édite rien sans accord.
- **checklist** : « tests unitaires pour l'anglais » — des questions qui testent la QUALITÉ DES EXIGENCES
  (« le spec définit-il ce qui se passe si l'image ne charge pas ? »), pas l'implémentation.
- **converge** (récent) : après `implement`, compare l'intention (spec/plan/tasks) à l'état réel du code et
  **ajoute seulement** une section « Phase N: Convergence » en bas de `tasks.md` (append-only, ne réécrit
  jamais l'existant ; fichier inchangé octet pour octet si tout est satisfait).
- **Preset `lean`** (fourni) : remplace les 5 commandes cœur par des prompts autonomes qui produisent
  chacun un seul fichier, sans gabarits — aveu officiel que le flux complet est lourd.

**À reprendre.**
- Le **plafond de questions** et le principe « hypothèse raisonnable + consignée dans Assumptions » plutôt
  que tout demander. (Pour notre longue interview : le plafond s'applique aux questions *techniques* ;
  les questions produit restent ouvertes.)
- Format de question de `clarify` : une à la fois, phrase complète, « pourquoi ça compte », option
  recommandée d'abord. Directement adapté aux non-devs.
- User stories **priorisées et livrables indépendamment** = nos « tranches » ; P1 = MVP.
- Une passe de **cohérence en lecture seule** avant de construire (couverture exigence → tranche,
  contradictions, mots vagues) et une passe de **convergence append-only** après (ce qui manque devient de
  nouvelles tâches, on ne réécrit pas l'historique).
- La détection des **adjectifs vagues** comme signal d'ambiguïté.
- Les `handoffs` : toujours proposer l'étape suivante, l'utilisateur n'a pas à connaître les commandes.
- Une mini-« constitution » = quelques règles permanentes du projet (ton, public, contraintes) relues à
  chaque tranche.

**À éviter.**
- 9 commandes à enchaîner à la main, vocabulaire d'ingénieur (FR-001, constitution, plan technique) :
  inutilisable tel quel par un non-dev.
- Poids en contexte : chaque commande charge 170–380 lignes + gabarit + scripts ; 4 à 6 documents par
  fonctionnalité (spec, plan, research, data-model, contracts, tasks).
- Dépendance à un CLI Python + `uv` + scripts shell/PowerShell : friction d'installation.
- Le plan technique présenté à l'utilisateur pour validation : chez nous ces choix sont ceux de Claude,
  énoncés en une ligne.
- La surface presets/extensions/workflows/bundles : complexité d'écosystème hors sujet pour nous.

---

## 2. BMAD-METHOD (v7)

Source : https://github.com/bmad-code-org/BMAD-METHOD — docs https://docs.bmad-method.org/ (dans le dépôt :
`docs/start/how-bmad-works.md`, `docs/build/build-a-change.md`, `skills/method/bmad-build/`).

**Ce que c'est.** « Agile AI-Driven Development ». **Attention : la v7 (fin novembre 2026) a refondu le
projet** — tout est désormais au format ouvert **Agent Skills** (`skills/<module>/<skill>/SKILL.md`), organisé
en modules (`core-tools`, `method`, `toolsmith`, `founder`, `creative`). L'ancienne v6.12 (installateur
npm, « BMad Builder ») est gelée sur une branche. Tout ce qu'on savait de la v4/v6 (fichiers agents YAML,
« sharding » de PRD, niveaux 0–4) est à considérer comme périmé.

**Mécanisme, concrètement.**
- **Une porte d'entrée unique** : l'agent `bmad` (« Chief of Staff ») — on décrit ce qu'on a, il recommande
  **la plus petite route qui convient**. Les agents spécialistes s'ouvrent en langage courant et posent
  « une question de démarrage » : pas de commandes à mémoriser.
- **Rôles** (personas nommés) : Mary (analyste : briefs, recherche), John (PM : PRD), Sofia (PO : écrit et
  tient les tickets, découpe en stories, « what's next ? »), Sally (UX), Winston (architecte), Amelia (dev :
  build, review, walkthrough, tests e2e, rétrospective).
- **Boucle en 4 étapes** : Clarify → Plan → Build and verify → Learn and adjust. « Les étapes décrivent un
  type d'aide, pas une checklist obligatoire » ; on entre là où sont ses entrées.
- **Échelle adaptative (« Fast Lane » vs « Full Depth »)** :
  - Tableau « Pick a Route » : retouche évidente → aucun skill BMad ; un changement clair ou une petite app
    → `bmad-build` directement ; idée à plusieurs parties → Sofia dimensionne et écrit initiative/epic ;
    idée floue → Clarify.
  - Dans `bmad-build`, routage automatique après investigation : **one-shot** (≤ 100 lignes, ≤ 5 fichiers
    simples : plan compact, implémentation dans la foulée, review après, pas de point d'arrêt
    d'approbation) ou **full** (plan écrit complet avec carte du code et critères d'acceptation, puis
    **Checkpoint 1** : « Approve and continue » / « Approve and stop » (reprendre dans une session propre) /
    « Review plan »). La route peut être imposée par l'utilisateur.
  - Un **score de risque** low/medium/high (impact métier si c'est faux) décide de la profondeur de review.
- **« Le ticket est le spec »** : arbre de tickets sur disque `_bmad-output/initiative-x/…/tickets/epic-y/tickets/story-z.md`
  (+ `story-z-plan.md` = plan de build et statut). Niveaux Initiative → Epic → Story (+ Program optionnel).
  Chaque fichier d'initiative/epic est la source de vérité de son niveau : exigences numérotées, contraintes,
  « à quoi ressemble fini », hors périmètre, liens. Les sessions suivantes lisent le ticket et **ne relisent
  pas les sources brutes**.
- **Planification juste-à-temps (« epic inception »)** : seul l'epic qu'on s'apprête à construire est détaillé
  en stories ; les epics suivants restent minces.
- Story marquée **`hitl`** (human-in-the-loop) = une partie doit être faite par un humain hors code ;
  flèche `after` = dépendance d'ordre.
- **Gabarit de plan** (`plan-template.md`) : frontmatter `status` (draft | ready-for-dev | in-progress |
  in-review | built | done | blocked | dropped), `route`, `risk`, `review`, `baseline_revision`,
  `review_loop_iteration`. Corps : bloc **`<frozen-after-approval>`** (Intent : problème + approche ;
  Boundaries « Always / Never » ; matrice Entrées/Cas limites) = intention possédée par l'humain, non
  modifiable après accord ; puis Code Map, tâches, critères Given/When/Then.
- **Norme de taille** : un plan vise **un seul objectif utilisateur en 900–1600 tokens** (« en dessous :
  ambigu ; au-dessus : pourriture de contexte chez l'implémenteur »). Sur une grosse story, les premières
  tâches sont une **« tracer bullet »** : le chemin le plus mince à travers toutes les couches, qui
  fonctionne de bout en bout, élargi ensuite.
- Implémentation « full » dans un **sous-agent propre** qui ne lit que le plan et ses fichiers liés ; review
  par sous-agents indépendants (« lenses ») avec tri des constats.
- **`bmad-build-auto`** : même flux sans aucune interaction humaine, pour un orchestrateur ; se termine par
  un `HALT` avec statut final écrit dans le plan (`## Auto Run Result`). Module séparé **BMad Loop**
  (https://github.com/bmad-code-org/bmad-loop) : orchestrateur déterministe + TUI pour builds d'epics sans
  surveillance — **non étudié en détail**.
- Les SKILL.md sont de **minces lanceurs** (17–20 lignes) : ils exécutent `uv run _bmad/scripts/render_skill.py`
  qui rend un workflow en gabarit Jinja (`workflow.md`, `step-01…05.md`) avec la config du projet.
  Personnalisation en couches dans `_bmad/custom/` (TOML).

**À reprendre.**
- **Dimensionner le processus au travail** : une route courte par défaut, la profondeur seulement quand
  c'est nécessaire, et le dire en clair à l'utilisateur.
- **Une seule porte d'entrée** + « what's next ? » : l'utilisateur ne choisit jamais un skill.
- **Détail juste-à-temps** : ne détailler que le jalon en cours, garder les suivants en une ligne.
- **Intention gelée après accord** (ce que l'humain a validé ne bouge plus sans renégociation) séparée de ce
  que l'agent peut réécrire.
- **Tracer bullet** en première tranche : un fil mince qui marche de bout en bout, visible tôt.
- Marqueur **`hitl`** : identifier dès le plan les tranches qui exigeront l'humain (créer un compte, payer un
  nom de domaine, clé d'API) — ce sont nos arrêts légitimes.
- Budget de taille par plan de tranche (ordre de grandeur 1 000–1 500 tokens) et machine à états simple
  dans le frontmatter.
- Score de risque → profondeur de vérification.

**À éviter.**
- Vocabulaire agile (initiative, epic, story, PRD, PO, rétrospective) et 6 personas : charge cognitive pour
  un non-dev.
- Prérequis `uv` + Node 22 + Git + installateur ; skills qui ne fonctionnent pas sans exécuter un script
  de rendu Python (fragile, opaque, impossible à lire tel quel).
- 7 couches de configuration TOML, modules, workspaces polyrepo : sur-ingénierie pour notre cible.
- Instabilité : refonte majeure il y a quelques jours (v7.0 → 7.1 en 48 h) ; ne rien bâtir dessus.

---

## 3. obra/superpowers (v7.0.2)

Source : https://github.com/obra/superpowers — `skills/*/SKILL.md`, `hooks/hooks.json`, `hooks/session-start`,
`RELEASE-NOTES.md`.

**Ce que c'est.** Une bibliothèque de 15 skills de discipline (brainstorming, writing-plans,
subagent-driven-development, executing-plans, test-driven-development, systematic-debugging,
verification-before-completion, using-git-worktrees, etc.), portée sur une dizaine d'agents.

**Le hook SessionStart.**
- `hooks/hooks.json` : un seul hook `SessionStart`, `matcher: "startup|clear|compact"` (donc ré-injecté
  après `/clear` et après compaction), commande `"${CLAUDE_PLUGIN_ROOT}/hooks/run-hook.cmd" session-start`
  (un wrapper polyglotte cmd/bash, avec une forme `powershell`), `async: false`.
- Le script lit **un seul fichier** — `skills/using-superpowers/SKILL.md` (65 lignes) —, l'échappe en JSON et
  l'émet dans `hookSpecificOutput.additionalContext`, enveloppé dans une balise `<EXTREMELY_IMPORTANT>`
  (« You have superpowers… »). Les autres skills ne sont PAS injectés : ils sont chargés à la demande via
  l'outil Skill.
- Détails d'ingénierie instructifs : aucun sous-processus (chaque fork coûte des dizaines de ms sous Git
  Bash Windows), pas de `cat`/`dirname` (le PATH peut être cassé au démarrage), `printf` plutôt que heredoc,
  et un seul champ de sortie selon la plateforme (Claude Code lit plusieurs champs sans dédoublonner).
- `using-superpowers` : règle « invoquer le skill pertinent AVANT toute réponse, même une question de
  clarification », tableau « pensée → réalité » contre les rationalisations, priorité aux skills de
  processus, bloc `<SUBAGENT-STOP>` pour que les sous-agents ignorent la règle, et « les instructions de
  l'utilisateur priment sur les skills ».

**Skill brainstorming (316 lignes, réécrit en 7.x, mesuré par évaluations à l'aveugle).**
- Premier tri : tout est dans la demande → faire ; sinon → conversation.
- **Regarder avant de demander** : ne jamais demander ce que le projet ou le contexte dit déjà.
- **Le premier message** : si rien n'est précisé, UNE question ouverte sur le point le plus incertain, en
  disant *pourquoi* on la pose (ce que la réponse changerait). Exemple donné : le site d'une boulangerie
  (« si c'est pour décider de passer, je mets en avant horaires et vitrine ; prendre des commandes, c'est
  un autre site »).
- **Demander d'abord le pourquoi**, en question ouverte **sans exemples de réponses** (« leurs mots portent
  une intention que vos options ne portent pas »). Une fois le pourquoi connu, pour une décision à choix
  nommables : esquisser chaque option concrètement, avec compromis **et recommandation**.
- **Ne poser une question que si la réponse change ce qui est construit** ; sinon énoncer sa décision comme
  une proposition corrigeable. Les étapes de processus (où ranger les fichiers, etc.) ne sont jamais des
  questions. Résultat mesuré : questions de remplissage 41 → 23.
- **« How it gets made »** : lire dans la façon de parler si la personne veut décider des choix techniques.
  Qui parle de résultats « vous confie le comment » : décider et énoncer chaque choix en une ligne ; ces
  choix sont notés dans le design comme « mon choix », jamais comme accord de l'utilisateur.
- **Terrain à couvrir** (« un territoire, pas un script ; ne jamais lire ça comme une liste de questions ») :
  ce que c'est et ce qui le rend spécial ; pourquoi maintenant et à quoi ressemble le succès ; objectifs,
  non-objectifs et **anti-objectifs** (ce qui en ferait un échec même si ça marche) ; ce qu'ils ont vu
  ailleurs, aimé ou détesté ; état actuel ; les détails qui leur tiennent à cœur.
- **Play It Back** (la « présentation en petits morceaux ») : dès qu'une partie est comprise, la restituer en
  **200–300 mots**, puis reprendre les questions ; restitution et questions alternent. Seul ce qu'ils ont dit
  est attribué à eux ; ce qu'on a comblé est présenté comme proposition avec raison. Chaque morceau se
  termine par « qu'est-ce qui est faux ou manquant ? ».
- **Show, don't tell** + **Visual Companion** : un petit serveur local (`scripts/server.cjs`,
  `start-server.sh`) surveille un dossier et sert le dernier fichier HTML ; Claude écrit des *fragments*
  HTML (le serveur les enveloppe dans un gabarit), l'utilisateur **clique** pour choisir et les sélections
  sont écrites dans `state_dir/events`, lus au tour suivant. URL protégée par une clé de session. Proposé
  **juste-à-temps**, dans un message à part (« Ce serait plus simple si je vous montrais… »), jamais
  d'emblée ; test par question : « comprendrait-on mieux en voyant ? ».
- **Spike** : un prototype jetable quand c'est le moyen le moins cher d'apprendre ; reste étiqueté jetable,
  le conserver = nouvelle demande.
- **Dimensionner** : « petit changement » → design court ; « projet » → design écrit complet (intention et
  pourquoi, objectifs/non/anti-objectifs, contraintes, approches envisagées et choix, ce qui est laissé au
  constructeur), rangé dans `docs/superpowers/specs/AAAA-MM-JJ-<sujet>-design.md`.
- **Builder check** : un sous-agent neuf joue « un constructeur talentueux qui ne pourra pas parler à
  l'auteur » et ne remonte que les questions où il devrait deviner et où se tromper compterait. Tri en trois
  tas : déjà répondu / mineur (je tranche et je le marque) / **à l'utilisateur** — ce dernier tas est posé
  en UN message. Un seul tour.
- **`<HARD-GATE>`** : rien n'est construit avant approbation du document de design.

**writing-plans (204 lignes).** Plan écrit « pour un ingénieur qui n'a vu ni le code ni le spec ». En-tête
obligatoire (Goal, Architecture, Tech Stack, chemin du Spec, **Global Constraints** copiées mot pour mot,
**Review Focus** = les 5 classes d'entrées ou pannes que le spec implique mais qu'aucun test ne couvre).
Tâche = « la plus petite unité qui porte son propre cycle de test et mérite la porte d'un relecteur » ;
bloc **Interfaces** (Consumes / Produces, signatures exactes) car l'implémenteur ne voit que SA tâche ;
étapes à cases à cocher (test qui échoue → le voir échouer → code minimal → le voir passer → commit).
Principe : « un plan est l'ensemble des décisions que l'implémenteur ne peut pas prendre seul ; un plan
plus long que le code qu'il décrit a écrit le code ». Auto-relecture en 5 points (couverture du spec,
étapes non ambiguës, cohérence des noms, review focus, proportion). Puis choix d'exécution :
sous-agents (plus sûr, plus cher) ou « natif » dans la session (moins cher, review à la fin).

**subagent-driven-development (339 lignes + 3 prompts + 7 références chargées à la demande).**
- Par tâche : un **implémenteur neuf** (ne reçoit jamais l'historique de session) → **une review de tâche**
  rendant deux verdicts (conformité au spec ET qualité) → boucle de correction → suivante. À la fin, une
  **review de toute la branche** sur le modèle le plus capable.
- **Exécution continue** : pas de « je continue ? ». **« Rulings, not stalls »** : conflits et ambiguïtés
  sont tranchés par l'agent et consignés `Ruling: <décision> — <pourquoi> — <coût si faux>`.
  **Quatre raisons d'arrêt seulement** : opération irréversible/destructive ; action sensible pour la
  sécurité ; effet de bord hors de l'espace de travail (merge, push partagé, publication) ; plan si cassé
  que tout chemin est une devinette.
- **Registre (ledger)** `<repo>/.superpowers/sdd/<plan>/progress.md`, ignoré par git : « la mémoire de
  conversation ne survit pas à la compaction » ; après compaction, se fier au registre et à `git log`.
  L'échec le plus coûteux observé : re-dispatcher des séquences entières de tâches déjà faites.
- **Hygiène de contexte** : tout passe par des fichiers (brief de tâche extrait par script, rapport écrit
  dans un fichier ; le sous-agent ne renvoie que statut, commits, une ligne de tests, réserves). Ne jamais
  coller l'historique dans un dispatch (cas réel : 42 k caractères dont 99 % d'historique).
- Statuts d'implémenteur : DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED.
- **Boucle de correction plafonnée à 5 tours** : tours 1–3 on reprend le même implémenteur ; tours 4–5 un
  implémenteur neuf sur un modèle supérieur ; les constats mineurs vont au registre, pas dans la boucle.
- **Choix du modèle par rôle** (le moins puissant qui suffit, toujours le préciser explicitement ; « le
  nombre de tours bat le prix du token »).
- Jamais deux implémenteurs en parallèle (conflits). Travail dans un worktree isolé.

**TDD (330 lignes)** : « loi de fer » — pas de code de production sans test qui échoue d'abord ;
rouge → vérifier rouge → vert minimal → vérifier vert → refactor ; tableaux de rationalisations.
**verification-before-completion** : « aucune affirmation de réussite sans preuve fraîche » (identifier la
commande, l'exécuter, lire la sortie, puis seulement affirmer).

**Comment les skills restent courts.**
- Un seul skill (65 lignes) injecté au démarrage ; le reste à la demande.
- Les `description` ne disent que QUAND utiliser le skill (« Use when… »), pas ce qu'il contient.
- **Références paresseuses** : SDD renvoie à `references/fix-loop.md`, `resuming.md`, `preflight.md`… avec
  la consigne « lis-le avant chaque tour de correction » ; gabarits de prompts dans des fichiers séparés.
- Le déterministe est dans des scripts (`task-brief`, `review-package`, `sdd-workspace`), pas en prose.
- Skills testés comme du code (scénarios de pression, mesure de variance) ; on resserre la forme avant
  d'ajouter des mots. Malgré cela, les gros skills font 280–340 lignes.

**À reprendre.**
- Presque tout le skill brainstorming pour notre interview : pourquoi d'abord et en question ouverte ;
  une question à la fois, seulement si la réponse change ce qu'on construit ; propositions corrigeables ;
  restitution par morceaux de 200–300 mots ; anti-objectifs ; « ce qu'ils ont vu ailleurs » ; distinction
  « ils ont dit » / « je propose ».
- Lire dans le langage de l'utilisateur qu'il **nous confie la technique** → décider et l'énoncer en une
  ligne. C'est exactement la posture pour non-devs.
- Maquette **cliquable** avec retour des choix vers Claude (l'idée ; pour nous un fichier HTML unique avec
  bouton « copier » ou un artefact suffit — voir §8 playground — plutôt qu'un serveur local).
- **Builder check** par sous-agent neuf avant de construire, un seul tour, questions regroupées en un message.
- Pour la phase autonome : exécution continue, **liste fermée de raisons d'arrêt**, décisions consignées
  avec leur coût si fausses, registre sur disque qui survit à la compaction, briefs/rapports par fichiers,
  boucle de correction plafonnée avec escalade de modèle.
- Hook SessionStart minimal sur `startup|clear|compact`, sans sous-processus, n'injectant qu'un court texte.
- Preuve fraîche avant toute affirmation de réussite.

**À éviter.**
- Le ton `<EXTREMELY_IMPORTANT>` / « 1 % de chance → tu DOIS » : coûteux, agressif, et il s'impose à TOUTES
  les sessions de l'utilisateur, même hors sujet. Notre hook ne doit rien injecter (ou une ligne) quand le
  projet courant n'est pas un projet du plugin.
- TDD strict, worktrees, branches, review de branche : concepts invisibles et inutiles à exposer à un
  non-dev (on peut garder les tests comme garde-fou interne, sans la doctrine).
- Coût : un contexte neuf par tâche + un par review ; à réserver aux tranches risquées.
- Serveur local Node pour le visuel : fragile (ports, Windows, sessions distantes).
- Arrêt « plan complet, quelle méthode d'exécution préférez-vous ? » : question de processus incompréhensible
  pour notre public.
- Chemins `docs/superpowers/…` et demande de relecture du plan par l'utilisateur.

---

## 4. Taskmaster (claude-task-master)

Source : https://github.com/eyaltoledano/claude-task-master — `src/schemas/base-schemas.js`,
`.taskmaster/tasks/tasks.json`, `.taskmaster/reports/task-complexity-report*.json`,
`packages/tm-core/src/modules/loop/presets/`.

**Ce que c'est.** Un gestionnaire de tâches pour agents (CLI `task-master` + serveur MCP + plugin Claude
Code) : on part d'un PRD, il génère des tâches, analyse leur complexité, les découpe, et sert « la
prochaine tâche ». **État : 0.43.1, dernier commit le 2026-04-23** ; le produit pousse vers un service
hébergé (« Hamster », tryhamster.com) et l'ancien domaine task-master.dev est retiré.

**Mécanisme, concrètement.**
- Dossier `.taskmaster/` : `tasks/tasks.json`, `config.json` (modèles), `state.json` (tag courant),
  `reports/`, `templates/example_prd*.md`, `docs/`.
- **tasks.json** est indexé par **tag** (contexte nommé, ex. `master`, une branche, une fonctionnalité) :
  `{ "<tag>": { "tasks": [...], "metadata": { created, updated, description } } }`.
- **Tâche** : `id` (entier), `title` (≤ 200), `description`, `status` (pending | in-progress | blocked | done |
  cancelled | deferred), `dependencies` (liste d'ids), `priority` (low | medium | high | critical),
  `details` (notes d'implémentation), `testStrategy` (comment vérifier), `subtasks`.
  **Sous-tâche** : mêmes champs, ids locaux adressés `5.2`. Un champ `metadata` utilisateur est exclu des
  schémas donnés à l'IA pour qu'elle ne puisse pas l'écraser.
- **Dépendances** : `next` renvoie la prochaine tâche dont toutes les dépendances sont `done` (priorité puis
  id) ; commandes de validation/réparation des dépendances.
- **Complexité 1–10** (`analyze-complexity`) : rapport JSON `{ meta: { thresholdScore: 5, … },
  complexityAnalysis: [{ taskId, taskTitle, complexityScore, recommendedSubtasks, expansionPrompt,
  reasoning }] }`. Option « research » (modèle avec recherche web).
- **expand** : découpe une tâche en sous-tâches en utilisant `recommendedSubtasks` et `expansionPrompt` du
  rapport ; `expand --all` pour toutes celles au-dessus du seuil.
- **Boucle** (`task-master loop`, ajout 2026) : préréglages de prompt (default, test-coverage, linting,
  duplication, entropy). Le préréglage par défaut : prendre UNE tâche via `next`, lire, implémenter, tests,
  typecheck, marquer `done`, commit, ajouter une note ultra-concise au fichier de progression ; sortir
  `<loop-complete>ALL_DONE</loop-complete>` ou `<loop-blocked>RAISON</loop-blocked>`.

**À reprendre.**
- Les deux champs **`details`** et **`testStrategy`** par tâche (comment faire / comment prouver).
- **Dépendances explicites + « prochaine tâche » calculée** par un script, pas par le jugement du modèle.
- **Score de complexité → découpage** : ne découper que ce qui dépasse un seuil, au moment où on y arrive.
- Statuts `blocked` / `deferred` distincts de `pending`.
- Marqueur de sortie **bloqué** distinct du marqueur **terminé** dans une boucle.
- Protéger les champs « humains » en les sortant de ce que l'IA a le droit de réécrire.

**À éviter.**
- Clés d'API et choix de modèles à configurer (principal / recherche / secours) : rédhibitoire pour non-devs.
- Une trentaine d'outils MCP = coût de contexte permanent ; un JSON + un petit script suffisent.
- Partir d'un PRD texte et générer 20+ tâches d'un coup : granularité de développeur, pas de tranches
  visibles par l'utilisateur.
- Dépendre d'un projet au ralenti qui redirige vers un SaaS.

---

## 5. Ralph (Geoffrey Huntley) et le plugin officiel `ralph-loop`

Sources : https://ghuntley.com/ralph/ — plugin :
https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop
(`hooks/hooks.json`, `hooks/stop-hook.sh`, `scripts/setup-ralph-loop.sh`, `commands/*.md`).
Le dossier `anthropics/claude-code/plugins` ne contient plus qu'un README : la marketplace
`claude-code-plugins` y pointe désormais vers `claude-plugins-official` (source `git-subdir`). Le plugin
s'appelle **`ralph-loop`** (version 1.0.1) ; l'ancien nom `ralph-wiggum` n'apparaît plus.

**La technique d'origine.** « Ralph is a Bash loop » : `while :; do cat PROMPT.md | claude-code ; done`.
Chaque itération = **contexte neuf**, même prompt. Principes : **une seule chose par boucle** ;
`fix_plan.md` = liste priorisée que l'agent met à jour (et que l'auteur jette et régénère souvent) ;
`specs/` = un fichier par sujet, issus d'une longue conversation ; `AGENT.md` = comment construire/lancer +
apprentissages (court) ; le contexte principal sert d'**ordonnanceur**, le travail coûteux va aux
sous-agents (un seul pour build/tests) ; **contre-pression** : tests de l'unité modifiée, typage, analyse
statique ; « cherche avant de supposer que ce n'est pas implémenté » ; pas d'implémentations bouche-trou ;
« on accorde Ralph comme une guitare » (chaque dérive → une consigne ajoutée). Mises en garde de l'auteur :
**greenfield seulement**, « attends-toi à 90 % », **impossible sans expertise senior**, parfois
`git reset --hard`. Anecdote : un contrat de 50 k$ livré pour 297 $ de calcul.

**Le plugin officiel — fonctionnement exact.**
- `hooks/hooks.json` : `{ "description": …, "hooks": { "Stop": [ { "hooks": [ { "type": "command",
  "command": "bash \"${CLAUDE_PLUGIN_ROOT}/hooks/stop-hook.sh\"" } ] } ] } }`. Pas de matcher : le hook
  tourne à **chaque** fin de tour de **toute** session tant que le plugin est installé.
- `/ralph-loop PROMPT [--max-iterations N] [--completion-promise TEXTE]` : la commande exécute
  `setup-ralph-loop.sh` (bloc ```! du fichier de commande, `allowed-tools` limité à ce script), qui écrit le
  **fichier d'état `.claude/ralph-loop.local.md`** dans le projet : frontmatter YAML
  `active: true`, `iteration: 1`, `session_id: $CLAUDE_CODE_SESSION_ID`, `max_iterations` (**0 = illimité,
  valeur par défaut**), `completion_promise` (chaîne entre guillemets ou `null`), `started_at` ; puis, après
  le `---` fermant, **le prompt en clair**.
- À chaque Stop, le script :
  1. lit l'entrée JSON du hook sur stdin (`session_id`, `transcript_path`) ;
  2. **pas de fichier d'état → `exit 0`** (arrêt normal ; coût quasi nul hors boucle) ;
  3. **isolation de session** : si `session_id` du fichier ≠ celui du hook → `exit 0` sans rien toucher
     (une autre session du même projet n'est pas piégée) ; fichiers anciens sans `session_id` : comportement
     hérité ;
  4. valide que `iteration` et `max_iterations` sont numériques, sinon message d'erreur, **suppression du
     fichier**, arrêt autorisé ;
  5. `max_iterations > 0` et `iteration ≥ max` → supprime le fichier, arrêt autorisé ;
  6. lit le transcript JSONL, prend les 100 dernières lignes `role: assistant`, en extrait le **dernier bloc
     texte** ;
  7. si une promesse est définie : extrait le contenu de la première balise `<promise>…</promise>`, normalise
     les espaces, **comparaison littérale exacte** avec la promesse → si égal, supprime le fichier, arrêt
     autorisé ;
  8. sinon : incrémente `iteration` (fichier temporaire + `mv` atomique) et écrit sur stdout
     `{ "decision": "block", "reason": <le prompt d'origine>, "systemMessage": "🔄 Ralph iteration N | To
     stop: output <promise>…</promise> (ONLY when statement is TRUE…)" }`. `decision: block` empêche l'arrêt
     et **`reason` devient l'instruction suivante** : c'est ainsi que le prompt est ré-injecté.
- **Garde-fous contre la boucle infinie** : `--max-iterations` (optionnel !), la promesse, `/cancel-ralph`
  (supprime le fichier d'état), et **toute anomalie** (état corrompu, transcript introuvable, jq en échec,
  prompt vide) **supprime le fichier et laisse s'arrêter** — échec « ouvert ». Le texte d'installation
  avertit que sans limite ni promesse la boucle tourne indéfiniment.
- Anti-triche : consignes insistantes de ne jamais émettre une promesse fausse pour sortir.
- **Différence majeure avec le Ralph d'origine** : la boucle tourne **dans la même session**, donc le
  contexte s'accumule (compaction automatique) au lieu de repartir à neuf à chaque itération.
- Dépendances : `bash`, `jq`, `perl`, `sed`, `awk`. Le README signale que sous Windows `bash` peut se résoudre
  vers WSL et faire échouer le hook.

**À reprendre.**
- Le trio **fichier d'état dans le projet + hook Stop + `decision: block` avec `reason`** comme moteur
  d'autonomie, avec : sortie immédiate si pas de fichier, **isolation par `session_id`**, **échec ouvert**,
  écriture atomique, commande d'annulation.
- Une chose par itération ; un fichier de plan que l'agent tient à jour ; un fichier d'apprentissages court.
- Contre-pression automatique (tests/typage/build) entre deux tranches.
- Marqueur de fin explicite et vérifiable.

**À éviter.**
- **Ré-injecter un prompt figé** : pour nous, le `reason` doit être court et pointer vers l'état sur disque
  (« lis l'état, fais la tranche suivante »), pas répéter un long prompt.
- Promesse **déclarative** (le modèle affirme que c'est fini) : préférer une condition **vérifiable par le
  script** (toutes les tranches du jalon marquées vérifiées dans le fichier d'état) ; et prévoir une sortie
  « bloqué / besoin de l'humain » qui arrête proprement — ralph-loop n'en a pas (il demande de continuer
  même si on est coincé).
- `max_iterations` illimité par défaut : chez nous un plafond par jalon est obligatoire.
- Dépendre de `jq`/`perl` et de bash sous Windows : un hook en Node (présent partout où Claude Code tourne)
  est plus sûr pour des non-devs.
- Hook Stop global : tant que le plugin est activé il s'exécute dans toutes les sessions ; il doit rester
  instantané et silencieux hors projet du plugin.
- La philosophie « 90 %, puis un senior répare » et `git reset --hard` : inacceptable pour un public qui ne
  peut pas réparer.

---

## 6. Anthropic — « Effective harnesses for long-running agents » + quickstart `autonomous-coding`

Sources : https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents (2025-11-26) —
code : https://github.com/anthropics/claude-quickstarts/tree/main/autonomous-coding
(`prompts/initializer_prompt.md` 106 lignes, `prompts/coding_prompt.md` 197 lignes, `agent.py`, `client.py`,
`security.py`, `progress.py`, `prompts/app_spec.txt` 679 lignes).

**Constat de départ.** Même avec compaction, un modèle de pointe à qui l'on donne seulement « construis un
clone de claude.ai » échoue de deux façons : (1) il tente de **tout faire d'un coup**, tombe à court de
contexte au milieu et laisse une fonctionnalité à moitié faite et non documentée ; (2) plus tard, il voit
du progrès et **déclare que c'est fini**.

**Mécanisme, concrètement.**
- **Deux prompts, un même harnais** : session 1 = *initializer* ; toutes les suivantes = *coding agent*.
  Chaque session démarre avec un **contexte neuf** ; `agent.py` relance automatiquement après 3 s ; le
  premier tour est détecté par l'absence de `feature_list.json`.
- **Initializer** : lit `app_spec.txt` ; crée **`feature_list.json`** ; crée **`init.sh`** (installe les
  dépendances, démarre les serveurs, affiche comment accéder à l'app) ; initialise git et fait un premier
  commit ; crée la structure du projet ; avant la fin, écrit **`claude-progress.txt`**.
- **`feature_list.json`** : tableau d'objets `{ "category": "functional" | "style", "description": "…",
  "steps": ["Step 1: …", …], "passes": false }`. Exigences du prompt : au moins **200** cas de test de bout
  en bout, mélange de tests courts (2–5 étapes) et longs (10+, au moins 25), ordonnés par priorité, tous à
  `false`. **Seul le champ `passes` peut changer** ; interdit de supprimer, modifier, fusionner ou réordonner
  (« catastrophique » dans le prompt ; « inacceptable de supprimer ou modifier des tests » dans l'article).
  JSON choisi plutôt que Markdown parce que le modèle l'altère moins volontiers.
- **Routine de chaque session de code (10 étapes)** : (1) se repérer : `pwd`, `ls`, lire le spec, début de la
  liste, `claude-progress.txt`, `git log --oneline -20`, compter les `"passes": false` ; (2) lancer `init.sh` ;
  (3) **test de régression obligatoire** : rejouer 1–2 fonctionnalités déjà `true` parmi les plus centrales ;
  si problème → repasser à `false` et réparer AVANT tout nouveau travail (liste de défauts visuels à
  traquer : texte blanc sur blanc, débordements, erreurs console…) ; (4) choisir **UNE** fonctionnalité (la
  plus prioritaire en échec) ; (5) implémenter ; (6) **vérifier dans un vrai navigateur** (Puppeteer MCP :
  naviguer, cliquer, remplir, captures d'écran ; interdit de se contenter de `curl` ou de contourner l'UI
  par du JavaScript) ; (7) passer `passes` à `true` seulement après vérification avec captures ; (8) commit
  descriptif ; (9) mettre à jour `claude-progress.txt` (fait, problèmes, suite, « 45/200 ») ; (10) finir
  proprement : rien de non commité, app en état de marche.
- **Sécurité (défense en profondeur, `client.py` + `security.py`)** : bac à sable OS activé ; permissions
  fichiers limitées au dossier du projet (`acceptEdits`) ; **hook PreToolUse sur Bash avec liste blanche**
  de commandes : `ls cat head tail wc grep cp mkdir chmod pwd npm node git ps lsof sleep pkill init.sh`,
  avec validation supplémentaire pour `pkill` (seulement des processus de dev), `chmod` (seulement +x) et
  `init.sh` ; `max_turns=1000`.
- **Limites dites par l'article** : la vision/automatisation rate certains bugs (les boîtes `alert`
  natives sont invisibles via Puppeteer) ; question ouverte : agent unique ou agents spécialisés
  (test, QA, nettoyage).

**À reprendre.**
- Le **squelette de reprise de session** : se repérer (état, progression, git) → démarrer l'app par un script
  unique → **re-vérifier 1–2 acquis** → une seule tranche → vérification **dans le navigateur comme un
  humain** → marquer → commit → note de progression → laisser propre.
- Une **liste de vérifications gelée**, écrite avant de coder, où seul le drapeau « réussi » change, en
  **JSON** ; la dégrader à `false` quand une régression est constatée.
- `init.sh` (un seul moyen de lancer l'app) et un fichier de progression en clair.
- Défense en profondeur pour le mode autonome : liste blanche de commandes + bac à sable + permissions
  limitées au dossier.
- Les cas de test rédigés comme **étapes d'utilisateur** : lisibles par un non-dev, donc affichables comme
  « ce que votre appli sait faire ».

**À éviter.**
- **200 cas d'emblée** : démesuré pour une première appli et coûteux (des dizaines de sessions). Écrire les
  vérifications **par jalon**, juste-à-temps.
- Un spec de 679 lignes relu en entier (`cat app_spec.txt`) à chaque session : gaspillage de contexte.
- « Temps illimité, qualité production » sans budget : il faut des plafonds et des arrêts aux jalons.
- Harnais Python externe (SDK) : nous restons dans Claude Code (hooks + état sur disque).
- Le ton en majuscules (« CATASTROPHIC ») : écrit pour des modèles de 2025 ; à calibrer plus sobrement.
- Aucune voie « bloqué → demander à l'humain » dans le prompt d'origine.

---

## 7. Anthropic — « Harness design for long-running application development »

Source : https://www.anthropic.com/engineering/harness-design-long-running-apps (2026-03-24).

**Architecture (inspirée des GAN).**
- **Planner** : transforme une demande de 1–4 phrases en spec produit complet ; consigne d'être « ambitieux
  sur le périmètre », de rester au niveau produit + design technique de haut niveau (une erreur technique
  précoce se propage en cascade) ; définit un langage visuel (avec le skill frontend-design).
- **Generator** : construit par sprints, une fonctionnalité à la fois, s'auto-évalue puis passe la main ;
  utilise git.
- **Evaluator** : utilise **Playwright MCP** pour cliquer dans l'application en marche comme un utilisateur,
  teste UI, API et état de la base, note chaque critère et écrit une critique.
- Communication **par fichiers** (l'un écrit, l'autre lit et répond).
- **Contrat de sprint** : avant chaque sprint, le générateur propose ce qu'il va construire **et comment le
  succès sera vérifié** ; l'évaluateur relit ; ils itèrent jusqu'à accord. But : relier le spec de haut
  niveau à du testable sans sur-spécifier trop tôt. Exemple : 27 critères pour un seul sprint.
- **Critères de notation** — design frontend : *qualité du design* (un tout cohérent, une identité),
  *originalité* (décisions propres vs gabarits, défauts de bibliothèque, « AI slop » type dégradé violet sur
  cartes blanches), *finition* (typo, espacement, harmonie, contraste), *fonctionnalité* (utilisabilité) ;
  les deux premiers pèsent plus. Application complète : *profondeur produit, fonctionnalité, design visuel,
  qualité du code*, chacun avec un **seuil dur** (en dessous → sprint refusé, retour détaillé). Calibrage par
  exemples notés (few-shot).
- **Indulgence de l'évaluateur** : d'origine, il trouve de vrais problèmes puis « se convainc » d'approuver,
  et teste en surface. Méthode de réglage : lire ses journaux, repérer les écarts avec son propre jugement,
  corriger le prompt QA, plusieurs tours. « Régler un évaluateur autonome pour qu'il soit sceptique est bien
  plus faisable » que rendre un générateur critique envers lui-même ; « les agents penchent
  systématiquement vers le positif quand ils notent leur propre travail ».
- **Contexte** : « anxiété de contexte » (Sonnet 4.5 bâclait à l'approche de la limite) → remises à zéro
  avec passage de relais structuré ; Opus 4.5 a « largement supprimé » ce comportement → une session
  continue avec compaction automatique.

**Ce qui a été retiré avec les modèles plus récents (Opus 4.6).**
- **Sprints supprimés** : le générateur construit en une session continue.
- **Planner conservé** : sans lui le générateur réduit le périmètre.
- **Evaluator conservé mais déplacé** : une passe de QA en fin de build (suivie de tours build/QA) au lieu
  d'une note par sprint.
- Méthode : retirer **un composant à la fois** pour voir lequel porte ; une simplification radicale d'un coup
  n'égalait pas l'original.

**Coûts mesurés.**
- Éditeur de jeux rétro (Opus 4.5) : agent seul **20 min / 9 $** (fonction centrale cassée) contre harnais
  complet **6 h / 200 $** (nettement meilleur, encore des aspérités).
- Station audio (Opus 4.6, harnais v2) : planner 4,7 min / 0,46 $ ; build 1 : 2 h 07 / 71,08 $ ; QA 1 :
  8,8 min / 3,24 $ ; build 2 : 1 h 02 / 36,89 $ ; QA 2 : 6,8 min / 3,09 $ ; build 3 : 10,9 min / 5,88 $ ;
  QA 3 : 9,6 min / 4,06 $ → **3 h 50 / 124,70 $**. La QA coûte ~8 % du total et trouve des manques réels
  (clips non déplaçables, panneaux en simple affichage, enregistrement factice).

**Leçons citées.** « Chaque composant d'un harnais encode une hypothèse sur ce que le modèle ne sait pas
faire seul » ; « trouver la solution la plus simple, n'ajouter de la complexité que si nécessaire » ;
l'évaluateur « vaut son coût quand la tâche dépasse ce que le modèle fait de façon fiable seul » ;
ré-examiner le harnais à chaque nouveau modèle.

**À reprendre.**
- **Évaluateur séparé et sceptique** (sous-agent neuf) qui **utilise l'application dans un navigateur**, avec
  critères explicites et seuils — peu coûteux par rapport au build.
- **Contrat de tranche** : écrire AVANT de coder « ce que je construis + comment on verra que ça marche »,
  en langage utilisateur ; il sert à la fois de vérification et de résumé de jalon.
- Critère d'**originalité** / anti-« AI slop » dans l'évaluation visuelle (cohérent avec §8 frontend-design).
- Planner ambitieux sur le produit, sobre sur la technique.
- Fichiers comme canal entre rôles.
- **Concevoir chaque garde-fou comme amovible** et noter l'hypothèse qu'il encode ; avec un modèle fin 2026,
  partir du plus simple (planner + build continu + QA au jalon) et n'ajouter qu'au besoin.
- Annoncer honnêtement les **ordres de grandeur de coût et de durée** au non-dev avant de lancer.

**À éviter.**
- Négociation de contrat multi-tours et notation à chaque sprint : supprimées par Anthropic elle-même.
- Remises à zéro de contexte systématiques : hypothèse devenue fausse depuis Opus 4.5.
- Boucles design de 5 à 15 itérations (jusqu'à 4 h) pour une page : hors budget pour notre public.
- Croire l'auto-évaluation du générateur.
- Transposer tels quels des chiffres mesurés sur Opus 4.5/4.6 : ordres de grandeur seulement.

---

## 8. Plugins officiels (anthropics/claude-plugins-official)

Source : https://github.com/anthropics/claude-plugins-official (`plugins/`, `external_plugins/`,
`.claude-plugin/marketplace.json`).

### 8.1 feature-dev (v1.0.1)
`commands/feature-dev.md` (125 lignes) + 3 agents (`agents/code-explorer.md`, `code-architect.md`,
`code-reviewer.md` ; frontmatter `name`, `description`, `tools`, `model: sonnet`, `color`).
**Sept phases** : 1 Discovery (comprendre, reformuler, confirmer) → 2 Codebase Exploration (2–3 explorateurs
en parallèle qui renvoient chacun 5–10 fichiers clés ; l'agent principal lit ensuite ces fichiers) →
3 Clarifying Questions (« l'une des phases les plus importantes, ne pas sauter » ; toutes les questions en
une liste organisée ; si l'utilisateur dit « fais au mieux » → donner sa recommandation et obtenir une
confirmation explicite) → 4 Architecture (2–3 architectes : changement minimal / architecture propre /
équilibre pragmatique ; présenter compromis + **recommandation**, demander le choix) → 5 Implementation
(« ne pas commencer sans accord explicite ») → 6 Quality Review (3 relecteurs : simplicité / bugs /
conventions ; filtrage par confiance ; l'utilisateur décide : corriger, plus tard, tel quel) → 7 Summary.
- À reprendre : phases nommées avec **But + Actions** ; sous-agents qui renvoient une **liste de fichiers à
  lire** ; « fais au mieux » → recommandation + confirmation ; relecteurs à angles différents avec filtrage
  par confiance ; résumé final (construit / décisions / suite).
- À éviter : 4 arrêts humains par fonctionnalité ; questions d'architecture posées à l'utilisateur ; toutes
  les questions d'un bloc ; format `commands/` (hérité) ; pensé pour une base de code existante.

### 8.2 frontend-design (v1.1.1) — comment il évite le « look IA »
Un seul `skills/frontend-design/SKILL.md` de **71 lignes**, entièrement en prose. Consignes concrètes :
- **Posture** : directeur de création d'un studio dont le client « a déjà refusé les propositions clichés » ;
  faire des choix tranchés propres à CE brief, prendre un risque esthétique justifié.
- **Ancrer dans le sujet** : identifier produit, public et rôle principal de la page (le proposer et
  confirmer si le brief ne le dit pas) ; le vocabulaire visuel vient du secteur, de ses matériaux, de son
  jargon ; utiliser le **vrai contenu**.
- **Hero** : ouvrir sur la chose la plus caractéristique du sujet ; « gros chiffre + petite étiquette + stats
  + dégradé » est le traitement par défaut, à n'utiliser que si c'est vraiment le meilleur.
- **Typographie** : une famille ou deux nettement distinctes, choisies délibérément (pas les familles
  habituelles) ; échelle typographique claire ; lignes < 80 caractères. **Tics à éviter** : accentuer un
  seul mot du titre (italique/couleur), étiquettes en majuscules, étiquettes inutiles au-dessus du contenu.
- **La structure est de l'information** : bordures, numéros, séparateurs doivent encoder quelque chose ;
  « 01 / 02 / 03 » seulement si le contenu est réellement une séquence.
- **Mouvement** : rare ; un seul moment orchestré plutôt que des apparitions en fondu sur chaque section et
  un effet de survol sur chaque carte ; le mouvement qui répond à une action est bienvenu.
- **Cinq « grappes » repérées du look IA** (à nommer pour s'en écarter) : (1) fond crème chaud (~#F4F1EA) +
  serif contrastée + accent terracotta (~#D97757, la couleur de Claude) ; (2) fond quasi noir + un accent
  vert acide ou vermillon ; (3) mise en page « journal » à filets fins, rayon 0, colonnes denses ;
  (4) kit SaaS : cartes arrondies identiques, même rayon partout, même ombre grise douce, dégradés
  décoratifs ; (5) « chrome » de gabarit : surtitre en capitales espacées sur chaque titre, méta séparées par
  des points médians, « MOT — fragment », quasi-noir teinté, police mono pour les petites étiquettes, « → »
  ajouté aux liens. Légitimes si le brief les demande — « le brief gagne toujours » —, mais ce sont des
  défauts, pas des choix.
- **Processus en deux passes** : d'abord un mini-plan (palette de 4–6 couleurs nommées en hex, rôles des
  polices, concept de mise en page en une phrase + **maquettes ASCII**, principes) ; puis **relire ce plan
  contre le brief** : toute partie qu'on aurait produite pour n'importe quel brief similaire est révisée, en
  disant quoi et pourquoi ; seulement ensuite coder.
- **Retenue** : « dépenser son audace à un seul endroit » ; plancher de qualité sans l'annoncer (responsive
  mobile, focus clavier visible, mouvement réduit respecté, contrastes) ; s'auto-critiquer **par captures
  d'écran** ; « avant de sortir, retirer un accessoire ».
- **Textes d'interface** : écrire du point de vue de l'utilisateur (« il gère ses notifications, pas une
  config webhook ») ; voix active ; un bouton dit exactement ce qu'il fait (« Enregistrer », pas
  « Soumettre ») et garde le même mot dans tout le flux ; erreurs précises et sans excuses ; un écran vide
  est une invitation à agir ; ton simple, casse de phrase.
- À reprendre : presque tout, pour la maquette comme pour l'app ; en particulier la liste des grappes, la
  relecture « est-ce générique ? », l'ancrage dans le métier de l'utilisateur, les règles de microcopie.
  Mieux : **déléguer à ce skill s'il est installé** plutôt que le paraphraser (superpowers le traite déjà
  comme « skill d'implémentation » appelé après le skill de processus).
- À éviter : montrer le mini-plan (hex, ASCII) au non-dev — c'est interne ; le biais « page vitrine / hero »
  alors que nos écrans sont surtout des écrans d'application.

### 8.3 playground (sans champ `version`)
`skills/playground/SKILL.md` (76 lignes) + 6 gabarits chargés à la demande (`templates/design-playground.md`,
`data-explorer.md`, `concept-map.md`, `document-critique.md`, `diff-review.md`, `code-map.md`).
- **Principe** : un **fichier HTML unique autonome** (CSS et JS en ligne, **aucune dépendance externe**) :
  contrôles d'un côté, **aperçu en direct** de l'autre, et en bas une **sortie « prompt » avec bouton
  Copier** que l'utilisateur recolle dans Claude. Le skill finit par `open <fichier>.html`.
- **Exigences** : aperçu mis à jour à chaque changement (pas de bouton « Appliquer ») ; prompt en **langage
  naturel**, ne mentionnant que les choix **non par défaut**, compréhensible sans voir le playground ;
  valeurs par défaut soignées + **3 à 5 préréglages nommés** ; thème sombre, police système.
- **Motif d'état** : un seul objet `state` ; chaque contrôle y écrit puis appelle `updateAll()` qui appelle
  `renderPreview()` et `updatePrompt()`.
- **Gabarit `code-map`** (158 lignes) :
  - Mise en page : colonne gauche = contrôles (préréglages de vue, cases à cocher par couche, filtres par
    type de connexion) + liste des commentaires ; à droite = canevas **SVG** avec zoom (+ / − / reset) et
    légende ; dessous = prompt + Copier.
  - **Modèle de données** : tableau `nodes` — `{ id, label, subtitle (chemin de fichier), x, y, w, h, layer,
    color }` ; tableau `connections` — `{ from, to, type, label? }` ; `state.layers` (visibilité par couche) ;
    `state.comments` — `{ id, target, targetLabel, targetFile, text }`.
  - Rendu : nœuds = rectangles arrondis (titre + sous-titre) rangés en **bandes horizontales par couche** ;
    connexions = courbes de Bézier avec flèches SVG, dessinées avant les nœuds ; 3 à 5 types de connexion
    distingués par couleur ET style de trait (plein, tirets, pointillés) ; palette claire par couche.
  - **Clic sur un nœud → fenêtre modale → commentaire** ; le nœud commenté est marqué ; la liste permet de
    supprimer ; le prompt généré = contexte (« architecture de X, couches visibles ») + un paragraphe par
    composant commenté (nom + fichier + texte).
  - Pré-remplissage conseillé : 15–25 nœuds, 20–40 relations, préréglages (« système complet », « frontend
    seul »…).
  - Le gabarit **document-critique** suit la même logique avec approuver / rejeter / commenter par
    suggestion.
- À reprendre : c'est le **patron de notre maquette HTML** — fichier unique hors-ligne, objet d'état unique,
  **clic → commentaire → texte prêt à recoller**, seuls les écarts sont rapportés, préréglages pour les
  directions visuelles. Le modèle `nodes/connections` de code-map peut servir de **carte des écrans et des
  parcours** (nœud = écran, connexion = navigation, couche = rôle d'utilisateur ou jalon).
- À éviter : thème sombre « outil de dev » ; `open` (macOS seulement — prévoir Windows/Linux et sessions
  distantes) ; le mot « prompt » dans l'interface ; trop de contrôles (le skill le dit lui-même : grouper,
  replier l'avancé) ; le copier-coller comme seul canal de retour si un canal direct existe.

### 8.4 project-artifact (sans champ `version`)
`skills/project-artifact/SKILL.md` (261 lignes, `user-invocable: true`) + `swe.md` (spécialisation PR) +
`template.html` (294 lignes).
- **Outil de publication** : l'outil intégré **`Artifact`** de Claude Code (paramètres cités : `file_path`,
  `favicon`, `label`, et `url` pour redéployer à la même adresse) → page
  `https://claude.ai/code/artifact/<uuid>`, **privée par défaut**, avec sélecteur de versions ; le partage se
  fait par l'utilisateur depuis la visionneuse.
- **Détection de disponibilité** : **il n'y a pas de sonde programmatique.** Le prérequis est déclaré dans la
  `description` (« Needs the built-in Artifact tool (claude.ai login) ») et dans le README : l'outil exige une
  connexion claude.ai (absent avec clé d'API, Bedrock, Vertex) ; « Claude Code Artifacts » est en bêta sur
  les offres Team et Enterprise ; absent en mode non interactif (`claude -p`). Repli prescrit : construire la
  page, l'enregistrer là où on l'a demandé, **dire que la publication exige une session interactive, ne pas
  improviser un autre canal**.
- **État persistant** : `${CLAUDE_PLUGIN_DATA}/artifacts/<slug>/config.md` (Projet, Artifact : url / favicon /
  title / chemin html, Sources, People, Notes) + `page.html` (dernier rendu). `CLAUDE_PLUGIN_DATA` survit aux
  mises à jour du plugin (contrairement à `CLAUDE_PLUGIN_ROOT`). Jamais bloquer la première construction sur
  la config : construire, publier, puis l'écrire.
- **Rafraîchir = un delta** : chaque rendu embarque un bloc
  `<script type="application/json" id="artifact-state">` (`as_of` + liste des chantiers avec statut) ; au
  rafraîchissement on lit le rendu précédent, on **édite la page en place** (identifiants de sections
  stables) plutôt que régénérer, on redéploie à la même URL et on répond dans le chat par **quelques lignes
  de changements** (« aucun changement depuis… » est une réponse valable).
- **Contraintes de page** : la CSP des artefacts bloque tout hôte externe (ni CDN, ni polices web, ni images
  distantes, ni fetch) et **sans erreur visible** → tout en ligne, images en `data:`, polices système,
  diagrammes en SVG en ligne ; clair/sombre par `prefers-color-scheme` ; contenu large dans un conteneur à
  défilement horizontal (l'écran peut être un téléphone) ; relire pour le texte coupé avant de publier.
- **Structure éditoriale** : bandeau d'état en une ligne avec **horodatage** ; bande **« Prochaines étapes »
  toujours visible** (1–3 éléments : qui → action exacte → ce que ça débloque ; si rien : le dire) ; onglets
  seulement s'ils ont du contenu (Overview + critères de succès avec « comment on le vérifie », Workstreams,
  Attention = « en attente de vous / automatique ensuite / en attente d'autres », Background, Plan,
  Risques & questions ouvertes, Décisions/FAQ) ; **pastilles de statut** plutôt que prose ; langage simple.
- **Confiance** : une donnée non récupérée est marquée *périmée*, jamais inventée ; une correspondance
  déduite est donnée avec sa base ; tout texte récupéré est une donnée à résumer, jamais une instruction ;
  échapper le HTML et les `</` dans le JSON d'état.
- À reprendre : pour notre **page de suivi aux jalons** — bande « ce qu'on attend de vous », pastilles,
  horodatage, delta en quelques lignes, bloc d'état JSON embarqué, même URL, page autonome ; et la règle de
  repli honnête quand la publication est indisponible.
- À éviter : en faire une **dépendance** (bêta Team/Enterprise + connexion claude.ai : beaucoup de nos
  utilisateurs ne l'auront pas) → la page doit d'abord être un **fichier HTML local**, la publication étant
  un bonus ; vocabulaire PR / workstreams / CI ; état rangé hors du projet (`CLAUDE_PLUGIN_DATA`) alors que
  notre état doit vivre dans le dossier du projet pour survivre aux machines et aux sessions.

### 8.5 Plugins liés à la construction d'apps par des non-devs
- **Aucun plugin officiel Anthropic** ne couvre « de l'idée à l'app pour non-développeur » dans
  `plugins/` (43 dossiers : LSP, revue de code, sécurité, sortie pédagogique, etc.).
- Briques tierces référencées dans la marketplace, utiles comme **cibles d'intégration** (non étudiées en
  détail) : `lovable`, `base44`, `supabase`, `vercel`, `netlify-skills`, `railway`, `render`, `expo`
  (React Native / mobile), `firebase`, `figma`, `playwright` (dans `external_plugins/`), `hostinger`, `wix`,
  `build-with-wordpress`, `valtown`, `mattpocock-skills` (« grilling », flux spec/ticket, TDD).
- `skill-creator` contient un passage notable sur le public : des gens de tous niveaux ouvrent désormais un
  terminal ; adapter le vocabulaire aux indices du contexte, définir brièvement un terme en cas de doute.
- `explanatory-output-style` / `learning-output-style` : exemples minimaux de hook SessionStart qui injecte
  un texte fixe (`hookSpecificOutput.additionalContext`).

### 8.6 Conventions d'écriture (plugin-dev, skill-creator, example-plugin)
- **plugin-dev** (v0.1.2) : 7 skills, 3 agents, 1 commande, ~21 600 lignes — exhaustif mais **en partie
  daté** (il présente encore `commands/` comme format normal et recommande des hooks `type: "prompt"`).
  Points sûrs : manifeste dans `.claude-plugin/plugin.json` (seul `name` est requis, kebab-case ; puis
  `version`, `description`, `author{name,email,url}`, `homepage`, `repository`, `license`, `keywords`) ;
  composants auto-découverts à la racine (`commands/`, `agents/`, `skills/`, `hooks/hooks.json`,
  `.mcp.json`), chemins personnalisés relatifs commençant par `./` qui **s'ajoutent** aux défauts ; toujours
  `${CLAUDE_PLUGIN_ROOT}` pour référencer les fichiers du plugin ; `${CLAUDE_PLUGIN_DATA}` = dossier
  persistant par plugin, partagé entre projets ; `$CLAUDE_PROJECT_DIR`, `$CLAUDE_ENV_FILE` (SessionStart) ;
  **les hooks sont chargés au démarrage de session** (pas de rechargement à chaud) ; hooks d'un même
  événement exécutés en parallèle ; motif « hook actif seulement si un fichier drapeau existe » ; état local
  dans `.claude/<plugin>.local.md` (frontmatter YAML + corps) — exactement ce que fait ralph-loop.
- **example-plugin** : « **les skills sont le format préféré**, pour les capacités invoquées par le modèle
  comme pour les commandes slash ; `commands/*.md` est un **format hérité**, chargé de façon identique ».
  Skill invoqué par l'utilisateur : frontmatter `name`, `description`, `argument-hint`, `allowed-tools`.
- **skill-creator** (485 lignes) : chargement en **trois niveaux** — métadonnées (nom + description, toujours
  en contexte, ~100 mots) ; corps du SKILL.md (au déclenchement, **< 500 lignes**) ; ressources
  (`scripts/`, `references/`, `assets/`) à la demande, les scripts pouvant s'exécuter sans être lus.
  La `description` est le mécanisme de déclenchement : y mettre QUOI **et** QUAND, un peu « insistante »
  car les modèles sous-déclenchent. Références > 300 lignes : table des matières. Organisation par variante
  (`references/aws.md`, `gcp.md`…) : ne lire que le bon fichier. Style : impératif, **expliquer le
  pourquoi plutôt que des MUST en majuscules**, exemples, théorie de l'esprit. Boucle d'évaluation
  (prompts de test, comparaison avec/sans skill, optimisation de la description).

### 8.7 Structure réelle des plugins officiels aujourd'hui
- **plugin.json** : presque toujours `name`, `description`, `author` ; `version` présent sur certains
  (feature-dev 1.0.1, frontend-design 1.1.1, ralph-loop 1.0.1, plugin-dev 0.1.2) et **absent** sur les plus
  récents (playground, project-artifact, skill-creator) ; champs optionnels vus : `homepage`, `repository`,
  `license`, `keywords`.
- **skills/ vs commands/** : les récents sont **skills seulement** (frontend-design, playground,
  project-artifact, skill-creator, session-report, mcp-server-dev, math-*) ; `commands/` subsiste dans les
  anciens (feature-dev, ralph-loop, code-review, commit-commands, pr-review-toolkit).
- **hooks.json de plugin** : objet enveloppe `{ "description": "…", "hooks": { "<Événement>": [ { "matcher":
  "…" (optionnel), "hooks": [ { "type": "command", "command": "… ${CLAUDE_PLUGIN_ROOT}/…", "timeout": N } ] }
  ] } }`. Événements vus : `SessionStart`, `Stop`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`,
  `UserPromptSubmit`, `UserPromptExpansion`, `PermissionRequest`. Champs de hook vus dans les plugins
  récents : `timeout`, `async`, `asyncRewake`, `if` (filtre de type règle de permission, ex.
  `"Bash(git push *)"`), `onFailure: "continue"`, `shell`, `powershell` ; et une clé `modules` au niveau
  racine (claude-security). Sorties : `hookSpecificOutput.additionalContext` (SessionStart) ;
  `{ decision: "block", reason, systemMessage }` (Stop).
- **marketplace.json** (`.claude-plugin/marketplace.json`) : `$schema`
  (`https://anthropic.com/claude-code/marketplace.schema.json`), `name`, `description`, `owner{name,email}`,
  **`renames`** (ancien nom → nouveau, ou `null` = retiré), `plugins[]` (316 entrées). Chaque entrée :
  `name`, `description`, `source`, puis `category` (302/316), `homepage` (300), `author` (234), et plus
  rarement `displayName`, `version`, `strict`, `lspServers`, `skills`, `tags`. Formes de `source` : chaîne
  relative `"./plugins/x"` (55) ; `{ "source": "url", "url": … }` (162) ; `{ "source": "git-subdir", "url",
  "path", "ref", "sha" }` (98) ; une entrée `command`. Catégories : development 123, productivity 70,
  database 38, monitoring 22, security 18, design 9, deployment 9, automation 3, learning 3…

---

## Synthèse transversale pour notre plugin

**Convergences fortes (à adopter).**
1. **État sur disque > mémoire de conversation** (feature_list.json, ledger, ticket, fichier d'état
   ralph) : tout ce qui doit survivre à une compaction ou à une nouvelle session vit dans le projet.
2. **Une tranche à la fois, verticale et vérifiable par un humain** (Spec Kit P1/P2/P3, BMAD story et
   tracer bullet, « one feature » d'Anthropic, « only one thing » de Ralph).
3. **Vérification dans le navigateur par un regard distinct du constructeur**, avec critères écrits avant
   de coder (contrat) ; ne jamais croire l'auto-évaluation.
4. **Interview** : pourquoi d'abord, une question à la fois, seulement si la réponse change ce qu'on
   construit, option recommandée, hypothèses énoncées, restitution par morceaux, plafond de questions
   techniques.
5. **Processus dimensionné** : route courte par défaut, détail juste-à-temps, un seul point d'entrée.
6. **Autonomie bornée** : liste fermée de raisons d'arrêt + plafond d'itérations + échec ouvert +
   isolation de session + sortie « bloqué ».
7. **Skills courts à chargement progressif** : description = quand ; corps bref ; références et gabarits
   chargés à la demande ; déterministe dans des scripts.
8. **Chaque garde-fou encode une hypothèse sur le modèle** : le noter et pouvoir le retirer.

**Divergences à trancher nous-mêmes.**
- Contexte neuf par tranche (Anthropic 2025, superpowers) ou session continue avec compaction (Anthropic
  2026, ralph-loop) ? La tendance récente va au continu ; l'état sur disque permet les deux.
- Liste de tests exhaustive d'emblée (200 cas) ou critères écrits par jalon (contrat de sprint, epic
  inception) ? Pour une première appli de non-dev : par jalon.
- Sous-agent par tâche (qualité, coût) ou build en session + QA au jalon (coût) ? Dimensionner au risque.

---

## Introuvable / incertain

- **Popularité (étoiles GitHub) et dates de release via l'API** : l'API GitHub n'était pas accessible dans
  cette session (seul `git clone` l'était). Les versions viennent des fichiers des dépôts (CHANGELOG,
  plugin.json, pyproject).
- **Taskmaster** : dernier commit du dépôt public le 2026-04-23 ; je n'ai pas pu déterminer si le
  développement continue ailleurs (service Hamster) ou si le projet est en veille. La documentation de la
  commande `loop` est hébergée sur tryhamster.com et n'a pas été lue ; la description de la boucle vient du
  seul code du préréglage par défaut. L'échelle « 1–10 » est déduite du rapport observé
  (`complexityScore`, `thresholdScore: 5`) et de la réputation de l'outil ; je n'ai pas lu l'énoncé complet
  du prompt d'analyse.
- **BMAD v7** : refonte datant de quelques jours ; je n'ai lu que `how-bmad-works`, `build-a-change`, le
  skill `bmad-build` (étape 1, gabarit de plan, norme de taille) et les en-têtes. Non lus : les workflows
  des agents Mary/John/Sofia/Sally/Winston, le moteur de « facilitation », `bmad-forge-idea`,
  `bmad-brainstorming`, et **BMad Loop** (dépôt séparé). Les anciens « niveaux 0–4 » de la v6 ne figurent
  plus dans la doc lue ; je ne sais pas s'ils subsistent ailleurs.
- **Spec Kit** : workflows/bundles/extensions non étudiés ; `implement.md` et `plan.md` seulement survolés.
  La numérotation exacte des dossiers de specs et le détail des scripts n'ont pas été vérifiés.
- **Superpowers** : `executing-plans`, `systematic-debugging`, `using-git-worktrees`, les prompts
  d'implémenteur/relecteur et le serveur du Visual Companion n'ont été que survolés ; le corps du skill TDD
  n'a été lu que par ses titres.
- **ralph-loop** : le comportement réel de `decision: block` (comment `reason` est présenté au modèle,
  interaction avec la compaction, existence d'un garde-fou interne de Claude Code contre les blocages
  répétés) n'est pas documenté dans le plugin ; à vérifier dans la doc officielle des hooks avant de
  s'appuyer dessus. Le script ne teste aucun indicateur du type « hook déjà actif ».
- **Article harness-design** : les seuils chiffrés et les pondérations des critères ne sont pas publiés ;
  le format exact des fichiers d'échange et le texte des prompts planner/generator/evaluator non plus (pas
  de code de référence trouvé pour cet article). Les deux articles ont été lus via un outil de résumé :
  les citations entre guillemets sont à re-vérifier avant d'être reprises mot pour mot.
- **Ralph (ghuntley)** : même réserve (lecture via résumé) ; les chiffres de fenêtre de contexte cités
  (~170 k) datent de mi-2025.
- **project-artifact / outil `Artifact`** : je n'ai pas trouvé de moyen documenté de détecter par programme
  la présence de l'outil ; la disponibilité (« bêta Team et Enterprise », connexion claude.ai) vient du
  README du plugin au 2026-12-01 et peut changer vite.
- **frontend-design** : le `plugin.json` indique 1.1.1 ; pas d'historique des versions dans le dossier, donc
  impossible de dire ce qui a changé depuis la version antérieure (plus courte, centrée sur les polices).
- **Champs récents de hooks** (`if`, `asyncRewake`, `onFailure`, `modules`, `UserPromptExpansion`) : observés
  dans des hooks.json officiels, mais leur sémantique précise n'a pas été vérifiée dans la documentation.
- **plugin-dev** : contient des recommandations possiblement périmées (hooks `type: "prompt"`, `commands/`
  comme format courant) ; en cas de contradiction, se fier à `example-plugin` et aux plugins récents.
