# Recherche (Phase 0)

Faite le 2 décembre 2026, avec Claude Code 2.1.334. Tout a été relu depuis les sources en ligne, pas depuis la mémoire.
Ce document est la synthèse. Le détail (extraits exacts, schémas JSON, liens par section) est dans `docs/notes/` :

| Notes détaillées | Sujet |
|---|---|
| [01-claude-code-plugins.md](notes/01-claude-code-plugins.md) | Plugins, skills, hooks, sous-agents, MCP, marketplace, validate, eval |
| [02-headless-limites-permissions.md](notes/02-headless-limites-permissions.md) | Mode non interactif, limites d'usage, permissions, Artifact |
| [03-methodes-existantes.md](notes/03-methodes-existantes.md) | Spec Kit, BMAD, superpowers, Taskmaster, Ralph, articles Anthropic, plugins officiels |
| [04-voir-app-mcp.md](notes/04-voir-app-mcp.md) | Playwright, Chrome DevTools, mobile, stacks |
| [05-comprendre-code.md](notes/05-comprendre-code.md) | dependency-cruiser, C4, graphe, AGENTS.md, MADR, tests |

Légende : **Vérifié** = lu dans la documentation actuelle ou testé ici. **Non observé** = documenté mais pas pu être essayé. **Introuvable** = aucune source.

---

## 1. Réponses aux questions à vérifier

### 1.1 Les commandes slash sont-elles des skills ? Quelle structure ?
**Vérifié.** Oui : « Custom commands have been merged into skills. » Le dossier `commands/` est un format hérité.
Source : <https://code.claude.com/docs/en/skills>, <https://code.claude.com/docs/en/plugins/manifest-reference>

```
mon-plugin/
├── .claude-plugin/plugin.json     ← seul "name" est obligatoire
├── .claude-plugin/marketplace.json ← si le dépôt sert aussi de marketplace
├── skills/<nom>/SKILL.md          ← une commande = un skill (/plugin:nom)
├── agents/<nom>.md                ← sous-agents
├── hooks/hooks.json
├── .mcp.json
├── bin/                           ← exécutables
├── scripts/ , templates/          ← simple convention
└── evals/<cas>/prompt.md + graders/*.md
```

- Appel : `/nom-du-plugin:nom-du-skill`. Sous-agents : `plugin:agent`. Outils MCP : `mcp__plugin_<plugin>_<serveur>__<outil>`.
- Un nom de plugin commençant par `claude-` ou `anthropic-` est refusé.
- Un `CLAUDE.md` à la racine du plugin n'est **pas** chargé.
- En-tête de SKILL.md utile : `name`, `description`, `when_to_use`, `argument-hint`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `model`, `context: fork`, `agent`. `description` + `when_to_use` sont coupés à 1 536 caractères.
- Variables remplacées dans le texte du skill : `$ARGUMENTS`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PLUGIN_ROOT}` (change à chaque mise à jour), `${CLAUDE_PLUGIN_DATA}` (survit aux mises à jour), `${CLAUDE_PROJECT_DIR}`. Attention : ce ne sont **pas** des variables d'environnement dans le terminal de Claude ; il faut les écrire dans le texte du skill.
- `` !`commande` `` s'exécute avant que Claude lise le skill ; si la commande échoue, tout le skill échoue.

### 1.2 Format de `hooks/hooks.json`
**Vérifié.** Il faut l'enveloppe `{"hooks": {...}}` :

```json
{
  "description": "…",
  "hooks": {
    "Stop": [
      { "hooks": [ { "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/stop.sh\"", "timeout": 30 } ] }
    ],
    "SessionStart": [
      { "matcher": "startup|resume|clear|compact", "hooks": [ { "type": "command", "command": "…" } ] }
    ]
  }
}
```
34 événements existent. Types de traitement : `command`, `http`, `mcp_tool`, `prompt`, `agent`. `Stop` n'accepte pas de filtre (`matcher`). Source : <https://code.claude.com/docs/en/hooks>

### 1.3 Empêcher Claude de s'arrêter (Stop / SubagentStop) sans boucle infinie
**Vérifié et testé** (y compris en `claude -p`).
- Le hook reçoit sur son entrée : `stop_hook_active`, `last_assistant_message`, `transcript_path`, `session_id`…
- Pour relancer : sortir avec le code 0 et écrire `{"decision":"block","reason":"<consigne pour la suite>"}`. Préférer cette forme au code de sortie 2.
- Protections : (a) le champ `stop_hook_active` ; (b) un plafond intégré de **8 relances consécutives** (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`) ; (c) notre propre compteur dans un fichier d'état, comme `ralph-loop`.
- **Conséquence de conception** : à cause du plafond de 8, le hook Stop ne peut pas enchaîner 30 tranches dans une seule session. Il sert à finir la tranche en cours et à passer à la suivante quelques fois ; la longue durée est assurée par le script de pilotage, qui lance une session neuve par tranche.
- Une erreur d'API (dont une limite d'usage) déclenche `StopFailure` et non `Stop` ; ce que renvoie ce hook est ignoré.

### 1.4 SessionStart et PreCompact
**Vérifié.**
- `SessionStart` (sources : `startup`, `resume`, `clear`, `compact`, `fork`) : ce que le script écrit est ajouté au contexte, 10 000 caractères au plus. La doc conseille un ton factuel (« État du projet : … ») plutôt que des ordres.
- `PreCompact` : peut sauvegarder l'état sur disque ; ce qu'il écrit devient une consigne pour le résumé.
- `PostCompact` ne peut rien réinjecter. Pour recharger l'état après un résumé, utiliser `SessionStart` avec le filtre `compact`.

### 1.5 Limites d'usage Pro/Max
Sources : <https://code.claude.com/docs/en/errors>, <https://code.claude.com/docs/en/interactive-mode>, <https://code.claude.com/docs/en/headless>, tickets GitHub `anthropics/claude-code`.

| Point | Réponse | Statut |
|---|---|---|
| Texte en interactif | `You've hit your session limit · resets 3:45pm`, `You've hit your weekly limit · resets Mon 12:00am`. Depuis 2.1.312, « 5-hour limit » remplace « session limit ». Un fuseau peut suivre : `resets 5am (Asia/Tokyo)` | Vérifié (doc + binaire) |
| Reprise intégrée en interactif | Oui depuis 2.1.234 (`autoContinueAtUsageLimit`, 3 reprises max). **Pas proposée en `-p`.** | Vérifié (doc) |
| `-p --output-format json` | Regarder `is_error`, `api_error_status` (429), `terminal_reason`. Une erreur d'API peut arriver avec `subtype:"success"`. | Doc + ticket |
| Code de sortie | **Pas fiable** (ticket #79500 : code 0 malgré l'erreur). | Ticket |
| `-p --output-format stream-json` | `{"type":"rate_limit_event","rate_limit_info":{"status":"allowed|allowed_warning|rejected","resetsAt":<secondes epoch>,…}}`. Champs `rateLimitType`, `overageStatus` présents dans le binaire mais non documentés. | Partiel |
| Attente intégrée en `-p` | `CLAUDE_CODE_RETRY_WATCHDOG=1` + `CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS` | **Non observé** sur abonnement |
| Hook | `StopFailure` avec `error:"rate_limit"`, sans heure de réinitialisation | Vérifié (doc) |
| Lire le quota | `/usage` fonctionne en `-p` sans appel au modèle | Testé (sortie abonné non vue) |

**Personne n'a pu déclencher une vraie limite ici** (pas d'abonnement dans ce conteneur). La détection sera donc : lecture du flux `stream-json` d'abord, texte du message en secours, attente par défaut prudente si l'heure est illisible. Elle sera testée par simulation et devra être confirmée sur une vraie machine.

**Outils existants** : `ralph-claude-code` (lit `rate_limit_event`, puis attend 60 min fixes sans lire l'heure) ; `claude-auto-resume` (format de message obsolète, permissions désactivées en bloc) ; `continuous-claude` (se freine lui-même). Aucun n'est à reprendre tel quel.

**Risque de facturation** :
- En `-p`, « the key is always used when present » : si `ANTHROPIC_API_KEY` existe, elle est utilisée, donc payante. Le script la retire de son environnement (ainsi que `ANTHROPIC_AUTH_TOKEN`).
- Ne pas utiliser `--bare` (ignore l'abonnement, les hooks et les plugins). La doc annonce que `--bare` deviendra le défaut de `-p` : **point à surveiller**.
- Les « crédits d'usage » supplémentaires ne se coupent que sur claude.ai. Le plugin le dira à l'utilisateur.

### 1.6 Outil Artifact
**Vérifié.** Un outil `Artifact` existe dans le CLI (connexion claude.ai, Pro/Max et plus). Il est « off by default » en `-p`. Détection : le skill demande à Claude de regarder sa liste d'outils et, sinon, de donner le chemin du fichier local (c'est ce que fait le plugin officiel `project-artifact`). Le script peut aussi lire la liste `tools` de l'événement `system/init`. **Introuvable** : un test programmatique fiable depuis un hook.

### 1.7 Serveurs MCP dans un plugin
**Vérifié.** `.mcp.json` à la racine du plugin (ou `mcpServers` dans `plugin.json`), avec `${CLAUDE_PLUGIN_ROOT}`. Ils démarrent automatiquement quand le plugin est activé et tournent hors bac à sable, avec les droits de l'utilisateur. Seuls les noms d'outils sont chargés d'avance (« tool search »). **Non observé** : l'écran d'approbation exact à l'installation ; la doc ne décrit qu'un avertissement général de confiance.

### 1.8 Travailler longtemps sans interruption, en restant sûr
**Vérifié (doc).**
- Modes : `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`. `auto` existe sur tous les abonnements et en `-p` (`--permission-mode auto --permission-prompts none`). `defaultMode:"auto"` est **ignoré** dans un fichier de projet : le script le passe en argument.
- Règles `permissions.allow / ask / deny` dans `.claude/settings.json` ; `deny` l'emporte toujours.
- Les règles `deny` sur Bash « are not a security boundary » (contournables). La vraie barrière est le bac à sable (`sandbox.enabled`, Linux : paquets `bubblewrap` et `socat`), avec `filesystem.denyRead` pour `~/.ssh` etc. et une liste de domaines réseau.
- En `-p` dans un dossier jamais approuvé, les règles `allow` du projet ne s'appliquent pas : les passer avec `--settings`.
- Le mode de permission n'est pas conservé par `--resume` : le repasser à chaque lancement.
- Les commandes en arrière-plan ne survivent pas d'un `claude -p` à l'autre : le serveur de développement est démarré par nos scripts.

### 1.9 `claude plugin validate` et `claude plugin eval`
**Vérifié (aide du CLI + doc).** `claude plugin validate <chemin> [--strict]` vérifie manifestes, chemins, en-têtes, hooks, MCP. `claude plugin eval .` lit `evals/<cas>/prompt.md` + `graders/*.md` (types : `regex`, `tool_used`, `tool_order`, `file_exists`, `llm`, `baseline`), 3 essais par cas, comparaison avec et sans plugin. Chaque essai consomme de l'usage ; le rapport est publié sur claude.ai sauf `--no-publish`. **Incertain** : la commande peut être en accès anticipé.

---

## 2. Idées retenues et écartées

### Méthodes
| Source | À reprendre | À éviter |
|---|---|---|
| [Spec Kit](https://github.com/github/spec-kit) 1.4.7 | Une « constitution » écrite une fois ; étape de vérification de cohérence ; plafond de questions techniques | 9 commandes longues, vocabulaire de développeur, dépendance à Python |
| [BMAD](https://github.com/bmad-code-org/BMAD-METHOD) v7.1 | Une seule porte d'entrée, la voie la plus courte qui suffit ; première tranche « balle traçante » | Multiplication des personnages et des commandes |
| [superpowers](https://github.com/obra/superpowers) v7 | « Pourquoi » d'abord ; une question seulement si la réponse change ce qu'on construit ; restitution par petits morceaux ; liste fermée de raisons de s'arrêter ; décisions notées « quoi — pourquoi — coût si faux » ; boucle de correction plafonnée | Injection lourde dans chaque session ; serveur Node local |
| [Taskmaster](https://github.com/eyaltoledano/claude-task-master) 0.43 | Dépendances, « tâche suivante » calculée par script, score de complexité qui déclenche le redécoupage, statut « bloqué » distinct | Clés API, ~30 outils MCP ; projet peu actif |
| [Ralph](https://ghuntley.com/ralph/) / `ralph-loop` 1.0.1 | Fichier d'état + hook Stop qui réinjecte la consigne ; lié à la session ; en cas d'anomalie, on laisse s'arrêter | Itérations illimitées par défaut ; fin « déclarée » sans preuve ; pas de sortie « j'ai besoin de l'humain » |
| [Harnais Anthropic](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) + [code](https://github.com/anthropics/claude-quickstarts/tree/main/autonomous-coding) | Routine de session : relire l'état → init → revérifier 1-2 acquis → une seule fonctionnalité → vérifier dans le navigateur → cocher → commit ; seul le champ de statut change | 200 cas de test d'avance ; longue spec relue à chaque session |
| [Article de suite](https://www.anthropic.com/engineering/harness-design-long-running-apps) | Évaluateur séparé et sceptique, avec critères écrits ; « fini » défini avant de coder | Négociation de contrat à chaque lot (abandonnée par Anthropic) ; coût : 124 à 200 $ pour une app |
| Plugins officiels | `frontend-design` : s'y appuyer plutôt que le paraphraser ; `playground` code-map : une page HTML unique, sans bibliothèque ; `project-artifact` : bandeau « en attente de vous », repli honnête sans Artifact | `feature-dev` : 4 arrêts humains ; `plugin-dev` : en partie daté |

### Voir l'app
- **Web : `playwright-cli` + son skill** (recommandation actuelle de Playwright pour les agents ; environ 4 000 jetons chargés à la demande contre 5 600 à 9 400 en permanence pour le MCP ; chaque action produit du code de test). Playwright MCP en secours.
- `file://` est bloqué : la maquette est servie en HTTP local.
- **Tests enregistrés** : Playwright Test avec `webServer` (démarre l'app tout seul), un fichier par fonctionnalité.
- **Chrome DevTools MCP** 1.15 : optionnel, pour le diagnostic. Statistiques activées par défaut → toujours `--no-usage-statistics` et `--no-performance-crux`. Ne démarre pas en root, demande un vrai Chrome.
- **Mobile sous Linux** : (1) aperçu web Expo + Playwright en mode mobile, et Expo Go sur le vrai téléphone par QR code ; (2) émulateur Android avec Maestro (Java 17, parcours YAML rejouables) si `adb` et KVM sont là ; `mobile-mcp` en alternative (télémétrie à couper) ; (3) iPhone : pas de simulateur sous Linux — appareil réel ou service Expo payant. Expo MCP : compte obligatoire, donc optionnel.
- Versions actuelles : Expo SDK 58, Next.js 16, Vite 8, Tailwind 4, TypeScript 7.

### Comprendre le code
- **dependency-cruiser 18.9** sert à la fois de garde-fou (règles testées : une fonctionnalité n'importe une autre que par son `index.ts`, le code partagé n'importe aucune fonctionnalité, pas de cycles) et de source du graphe (JSON).
- **Piège majeur** : avec TypeScript 7.0, il analyse 0 fichier et annonce « aucune violation ». Il faut fixer `typescript@^6` et faire échouer le script si `totalCruised === 0`.
- La navigation entre écrans et les appels réseau ne sont pas des imports : une passe séparée est nécessaire.
- **Rendu du graphe** : page HTML unique avec notre propre SVG en colonnes (zéro dépendance, hors ligne, accessible), plus une vue liste. Cytoscape + dagre en secours (MIT, intégrables). LikeC4, elkjs et Mermaid intégré sont écartés (trop lourds ou licence).
- **Règle de vérité** : la structure vient uniquement du code ; Claude n'écrit que les textes ; une empreinte des fichiers marque les explications « à relire ».
- **AGENTS.md** : lu par Claude Code depuis 2.1.277 seulement s'il n'y a pas de CLAUDE.md. Schéma retenu : `AGENTS.md` = source unique, `CLAUDE.md` contient `@AGENTS.md`. Pas de lien symbolique.
- **MADR 4.0** : version française simplifiée (Le problème / Ce qu'on a envisagé / Ce qu'on a choisi et pourquoi / Ce que ça change).
- **Mermaid** : `flowchart LR` dans les `.md` uniquement.

---

## 3. Points incertains à garder en tête

1. Sortie réelle de `claude -p` au moment d'une limite d'abonnement (texte, JSON, code) : **non observée**.
2. Comportement de `CLAUDE_CODE_RETRY_WATCHDOG` sur un abonnement : **non observé**.
3. `--bare` annoncé comme futur défaut de `-p` : pourrait désactiver hooks et plugins dans le script.
4. Consommation silencieuse des crédits d'usage en `-p` : confirmée seulement pour un modèle ; à traiter par avertissement.
5. Écran d'approbation des serveurs MCP d'un plugin : non vu.
6. `claude plugin eval` : disponibilité à confirmer en l'essayant.
7. Fichier `settings.json` livré par un plugin : non documenté aujourd'hui → ne pas s'appuyer dessus.
8. Émulateur Android, KVM, noms de paquets système : non testables dans ce conteneur.
9. Les trois articles ont été lus via un outil qui résume : ne pas les citer mot pour mot.
10. API GitHub bloquée pendant la recherche : pas de dates de version officielles pour certains dépôts.

---

## 4. Passation : repartir d'une mémoire neuve (5 décembre 2026)

Faite avec **Claude Code 2.1.337**, sur l'ordinateur de l'utilisateur (NixOS, abonnement Claude Max, aucune clé API dans l'environnement).

Question : quels moyens a un plugin pour faire repartir le travail dans une mémoire neuve, sans geste de l'utilisateur, en conversation ouverte comme en arrière-plan ?

Deux sortes de preuves, à ne pas confondre :

- **Vu ici** = essayé pour de vrai sur la 2.1.337, avec un petit plugin « sonde » qui note ce que reçoivent les hooks, et un terminal simulé (tmux) pour la conversation ouverte. C'est sur ces faits que le plugin s'appuiera.
- **Doc** = lu dans la documentation en ligne le même jour. Attention : l'outil de lecture résume les pages, donc les citations sont à relire sur la page avant d'être recopiées ailleurs. Un fait seulement « Doc » n'est pas une base suffisante.

### 4.1 Ce qui est possible

| N° | Moyen | Ce que ça fait | Preuve |
|---|---|---|---|
| M1 | `claude -p "consigne"` | Session neuve sans écran, qui s'arrête à la fin de sa réponse. C'est ce que fait déjà le pilote. | **Vu ici** (essai 1) : marche sur l'abonnement ; les hooks d'un plugin tournent (SessionStart, UserPromptSubmit, Stop, SessionEnd avec `reason: "other"`). |
| M2 | `claude --bg "consigne"` | Session neuve en arrière-plan, qu'on peut rouvrir à l'écran avec `claude attach <id>`. | **Vu ici** (essai 2) : sur l'abonnement, hooks actifs, travail fait, puis la session reste au repos. `claude agents --json --cwd <dossier>`, `claude logs`, `claude stop`, `claude rm` marchent. **Doc** : « research preview » (<https://code.claude.com/docs/en/agent-view>). |
| M3 | Hook `SessionStart` avec `asyncRewake: true` qui sort avec le code 2 | « Réveille » Claude dans une session qui vient de s'ouvrir : il se met au travail sans que personne ne tape rien. Le texte du hook lui arrive comme un rappel du système, pas comme un message de la personne. | **Vu ici** (essais 5 à 8) : au démarrage et après `/clear`. **Doc** : « an `asyncRewake` hook that exits with code 2 wakes Claude immediately even when the session is idle » (<https://code.claude.com/docs/en/hooks>). |
| M4 | `/clear` tapé par la personne | Vide la conversation. Claude Code ferme la session (`SessionEnd`, `reason: "clear"`) et en ouvre une autre (`SessionStart`, `source: "clear"`, nouvel identifiant). | **Vu ici** (essai 4). **Doc** : « Start a new conversation with empty context » (<https://code.claude.com/docs/en/commands>). |
| M5 | Un « lanceur » : un programme qui ouvre `claude`, le ferme par un signal, puis en ouvre un autre | Change de session dans le même terminal, sans geste. | **Vu ici** (essai 8) : sur `SIGTERM`, Claude Code se ferme en 1,2 seconde (code 143), `SessionEnd` tourne, la session suivante s'ouvre dans le même terminal et reprend seule grâce à M3. Ce n'est pas une fonction de Claude Code : c'est un programme à nous. |
| M6 | Sous-agents (déjà utilisés) | Chaque sous-agent part d'une mémoire vide et rend un résumé. | Déjà prouvé en 0.1.0. **Doc** : « Each subagent starts with a fresh, isolated context window » (<https://code.claude.com/docs/en/sub-agents>). Limite : un sous-agent ne peut pas poser de question à la personne. |
| M7 | Résumé automatique de la conversation (déjà géré) | Claude Code résume quand la conversation est pleine ; nos hooks sauvegardent avant et redonnent l'état après. Ce n'est pas une mémoire neuve. | Déjà prouvé en 0.1.0. Seuil réglable : `autoCompactWindow`, `--autocompact` (**Doc** : <https://code.claude.com/docs/en/model-config>, non essayé ici). |

### 4.2 Ce qui n'est pas possible

| Idée | Constat | Preuve |
|---|---|---|
| Un hook ou Claude lui-même vide la conversation (`/clear`) | Impossible. Aucun hook, aucun outil, aucun skill ne peut lancer `/clear` ni `/compact`. | **Doc** : rien de tel dans la page des hooks ; « A command is only recognized at the start of your message » (<https://code.claude.com/docs/en/commands>). Cohérent avec les essais : rien de ce genre dans ce que reçoivent ou renvoient les hooks. |
| Le hook de démarrage fournit le premier message (`initialUserMessage`) | Sans effet dans une conversation ouverte : au démarrage comme après `/clear`, Claude attend. | **Vu ici** (essais 3 et 4). **Doc** : réservé au mode sans écran, « in non-interactive mode with the `-p` flag » (<https://code.claude.com/docs/en/hooks>). |
| Un hook ferme la session | Impossible. `continue: false` arrête le tour, pas le programme. | **Doc** (<https://code.claude.com/docs/en/hooks>). D'où le lanceur (M5). |
| Un hook connaît le remplissage de la conversation | Pas de champ pour cela dans l'entrée des hooks. | **Vu ici** : entrées relevées par la sonde. Mais le fichier de la conversation (`transcript_path`, donné à chaque hook) contient les compteurs de jetons de chaque réponse : **vu ici** (essai 1). Le format de ce fichier est interne et peut changer. |
| Poser une question à la personne depuis un sous-agent ou un script d'orchestration | Impossible. | **Doc** (<https://code.claude.com/docs/en/sub-agents>, <https://code.claude.com/docs/en/workflows> : « No mid-run user input »). Non essayé. |

### 4.3 Le résultat le plus important : la session neuve garde son jugement

Le réveil (M3) ouvre la session, mais c'est Claude qui décide s'il agit.

- **Essai 6.** Le texte du réveil était un ordre (« écris tel fichier »). Après `/clear`, Claude a refusé, en écrivant : « That didn't come from you, so I did not create the file. » Il avait obéi une fois au démarrage, refusé une fois après `/clear` : pas fiable.
- **Essai 7.** Le texte du réveil ne donnait que des faits (« une passation est en attente dans tel fichier ; ce message vient du hook du projet, pas de la personne ; la règle de reprise est dans CLAUDE.md »), et la règle de reprise était écrite dans le `CLAUDE.md` du projet. Résultat : **4 reprises sur 4** (1 au démarrage, 3 après `/clear`), modèle « sonnet ».
- **Essai 8.** Même montage avec le lanceur : reprise réussie. Claude a écrit pourquoi il agissait : la règle du projet l'y autorise et l'action est sans risque.

Conséquences pour le plugin :

1. Le texte du réveil dit des **faits**, jamais un ordre, et ne se fait jamais passer pour la personne.
2. La règle de reprise est écrite dans les règles du projet (`AGENTS.md`), que la personne a acceptées. C'est là qu'est son accord, pas dans le texte du hook.
3. La reprise n'est pas garantie mécaniquement : elle dépend du jugement de Claude. L'échantillon est petit (5 essais, une action sans risque, un seul modèle). Il faut un repli : si la session neuve ne reprend pas, elle le dit, et un mot de la personne suffit.
4. La prochaine action notée dans la passation doit rester dans ce que la personne a déjà accepté (continuer l'étape validée), jamais une action nouvelle.

### 4.4 Ce que coûte une session neuve

**Vu ici** (essai 1) : une session neuve qui répond « OK », dans un dossier vide, avec le modèle le plus léger, lit environ **27 500 jetons** avant de répondre (9 331 écrits dans le cache, 18 122 relus du cache). C'est le prix plancher d'un redémarrage : les règles de Claude Code, la liste des outils et des commandes. Un projet appforge y ajoute ses règles (`AGENTS.md`) et le résumé d'état (moins de 2 000 caractères). Ce chiffre sera remesuré dans un vrai projet pendant l'essai final.

**Doc** (<https://code.claude.com/docs/en/prompt-caching>, non essayé) : sur abonnement, le cache dure une heure. Après une pause plus longue, toute la conversation est relue au prix fort au message suivant. Une longue conversation coûte donc surtout après une pause ; une session neuve ne relit que le plancher.

### 4.5 Les essais, un par un

| Essai | Ce qui a été fait | Résultat |
|---|---|---|
| 1 | `claude -p` avec la sonde | Session sur l'abonnement, 4 hooks relevés, 27 453 jetons lus pour répondre « OK ». |
| 2 | `claude --bg "écris un fichier"` | Fichier écrit, session listée puis arrêtée et retirée. |
| 3 | Conversation ouverte, hook de démarrage avec `initialUserMessage` | Rien : Claude attend. |
| 4 | `/clear` dans cette conversation | `SessionEnd` (`clear`) puis `SessionStart` (`clear`) ; Claude attend. |
| 5 | Hook de démarrage `asyncRewake`, texte en forme d'ordre | Au démarrage : Claude agit sans message de la personne. |
| 6 | Le même, après `/clear` | Claude est réveillé mais **refuse** l'ordre. |
| 7 | Réveil factuel + règle dans `CLAUDE.md`, 4 fois | 4 reprises sur 4. |
| 8 | Lanceur : fermeture par signal, session neuve, réveil | Fermeture propre, session neuve, reprise seule. |

### 4.6 Non essayé, donc à ne pas affirmer

- Une vraie limite d'usage pendant une passation (impossible à déclencher sur commande).
- Le réveil avec les modèles les plus puissants, et avec une vraie action de plugin (lancer l'étape suivante) : ce sera l'objet de l'essai final.
- Le lanceur pendant qu'un sous-agent travaille : il ne doit fermer la session qu'au repos.
- Le seuil de résumé automatique (`autoCompactWindow`), les scripts d'orchestration (`workflows/`), les « monitors » : lus dans la doc, non essayés, non utilisés.
- `claude --bg` lancé depuis l'intérieur d'une session Claude : non essayé (les essais sont partis d'un environnement nettoyé, comme un terminal ordinaire).

### 4.7 Autre constat, sans rapport avec la passation

`claude plugin validate . --strict` échoue sur la 2.1.337 pour le plugin tel qu'il est publié (commit `56ca10f`) : « bin: claude.ai refuses a plugin with files in its bin/ folder, though Claude Code loads it. To publish there, move the files to another folder and run them by path. » **Vu ici.** **Doc** : « claude.ai and Cowork don't install a plugin that has this directory » (<https://code.claude.com/docs/en/plugins/components>). La 2.1.334 ne donnait pas cet avertissement.

Deux essais de plus sur ce point, faits sur une **copie jetable** du plugin (hors de ce dépôt), dossier `bin/` renommé :

| Essai | Ce qui a été fait | Résultat |
|---|---|---|
| 9 | Validation stricte de la copie, puis vraie session (`claude -p`) dans un projet appforge neuf, sans bac à sable : « lance `appforge etat resume` » | **Vu ici** : validation stricte réussie (code 0) ; un hook `asyncRewake` dans `hooks.json` est accepté ; la commande `appforge` est trouvée grâce au seul hook de démarrage. Plancher du démarrage dans un projet appforge : **29 666 jetons** au premier appel. |
| 10 | La même session, bac à sable activé par `appforge reglages appliquer` | **Vu ici** : commande trouvée, aucun refus. |

Non essayé : la commande appelée depuis un sous-agent ; un plugin chargé en cours de session, sans passage par le hook de démarrage (aujourd'hui, c'est Claude Code qui ajoute `bin/` lui-même dans ce cas).

Point bloquant pour ce déplacement : le test enregistré `tests/hooks.test.mjs`, « SessionStart : ajoute bin/ au PATH du terminal… », vérifie le nom de ce dossier. Le déplacer oblige à modifier ce test. La sortie `claude plugin validate . --strict --json` donne les avertissements sous une forme qu'une commande peut lire (`contents[0].warnings[].path`) : on peut donc contrôler « aucun autre avertissement que celui de `bin` » sans rien déplacer.

### 4.8 Essais faits pendant la construction (6 décembre 2026, Claude Code 2.1.337)

| Essai | Ce qui a été fait | Résultat (**vu ici**) |
|---|---|---|
| 11 | Session sans écran (`claude -p`, modèle léger) lancée avec une variable `APPFORGE_ATELIER=1`, et un plugin sonde qui note ce que voient les hooks | Les hooks voient `CLAUDE_CODE_ENTRYPOINT=sdk-cli`, la variable `APPFORGE_ATELIER=1` héritée du programme parent, et `CLAUDE_CODE_SESSION_ID` égal à l'identifiant de session reçu en entrée. Entrée du hook de démarrage : `cwd`, `hook_event_name`, `session_id`, `source`, `transcript_path`. |
| 12 | La même chose en session ordinaire, avec écran | Les hooks voient `CLAUDE_CODE_ENTRYPOINT=cli`. On distingue donc une session ordinaire d'une session sans écran. |
| 13 | Dans cette session ordinaire, une commande de terminal lancée par Claude affiche ses variables | La commande voit `APPFORGE_ATELIER=1`, `CLAUDE_CODE_ENTRYPOINT=cli` et `CLAUDE_CODE_SESSION_ID` (le même identifiant que celui des hooks). Le hook de démarrage ne s'est pas déclenché pour un sous-agent : seul `SubagentStop` porte un `agent_id`. |

À savoir aussi (vu à l'essai 11) : en session sans écran, une commande autorisée par une règle `Bash(echo *)` mais contenant une variable (`$NOM`) est refusée avant exécution : « A variable in this command can't be checked before it runs ». Les commandes que le plugin fait lancer ne contiennent donc pas de variable : `appforge passation` lit lui-même l'identifiant de session dans son environnement.

Ce que le plugin en tire :
- le réveil ne se déclenche jamais dans une session sans écran (valeur `sdk…`), ni dans une session du pilote (variable `APPFORGE_PILOTE=1`) ;
- le lanceur se signale par `APPFORGE_ATELIER=1`, que voient les hooks comme les commandes ;
- la taille de la conversation se lit dans le fichier d'enregistrement dont le hook de démarrage note le chemin (`projet/journal/session.json`). Forme vue : une ligne par message, type `assistant`, champ `message.usage` (`input_tokens`, `cache_read_input_tokens`, `cache_creation_input_tokens`, `output_tokens`), `isSidechain` à faux pour la conversation principale.

### 4.9 Le grand essai (6 décembre 2026, Claude Code 2.1.337, modèle du poste : Fable 5.2, effort « xhigh »)

Compte rendu complet et preuve : `docs/essais/passation-2026-12-06.md`. Tout ce qui suit a été **vu ici**.

| Essai | Ce qui a été fait | Résultat (**vu ici**) |
|---|---|---|
| 14 | Répétition avec un modèle léger, bac à sable allumé, vrais hooks du plugin, Claude ouvert par le lanceur | Passation complète en 40 secondes : note, fermeture par le lanceur, session neuve, reprise. La session neuve a d'abord vérifié les fichiers à la main, et a coupé la réponse de la commande de reprise. |
| 15 | Petit projet réel dans un dossier neuf, par le lanceur : interview, maquette, plan, première tranche | Quatre passations prouvées : trois à un changement d'étape, une entre deux tranches. Trois sans aucun geste. Les compteurs de la boucle de construction sont restés (« relance 0/10 »). |
| 16 | À la première réouverture par le lanceur dans ce dossier | Claude Code demande « Yes, I trust this folder ». Le choix par défaut est « No, exit ». La réponse est gardée dans `~/.claude.json` (`projects[dossier].hasTrustDialogAccepted`). La question n'est pas revenue quand `.claude/settings.json` a changé au moment du plan. |
| 17 | Mesure de la taille des conversations | Session neuve à sa première réponse : 41 910 jetons. Une fois la procédure de reprise lue : 61 262. Fin de l'interview : 122 793. Fin de la maquette : 159 933. Fin du plan : 159 418. |
| 18 | Dossier tout neuf : la première conversation commence avant que le projet existe | Le hook de démarrage ne note alors aucun enregistrement. Le fichier se retrouve par l'identifiant de session, sous `~/.claude/projects/<dossier>/<session>.jsonl`. |
| 19 | Construction dans le mode de permission réglé par le plan (« accept edits », bac à sable) | Claude Code demande une permission pour des commandes de l'assistant développeur qu'il ne peut pas vérifier d'avance (variable dans la commande, accolade avec guillemet). Chaque session neuve revient à ce mode. |
| 20 | Dossier rouvert avec `./atelier --permission-mode auto` | Claude s'ouvre en mode automatique : le lanceur transmet ses options. Sans passation en attente, rien ne démarre seul. Quitter Claude arrête le lanceur (code 0). |
| 21 | Sans lanceur, modèle léger : point de passation, puis `/clear` tapé par la personne | Avec l'ancien texte de réveil, une fois : la session neuve se réveille mais demande « voulez-vous que je reprenne ? ». Avec le texte qui rappelle que la personne vient de taper `/clear` : reprise seule, neuf secondes après. |
| 22 | La même chose avec le modèle du poste | Reprise seule, seize secondes après le `/clear`, après sept lectures de fichiers. |
| 23 | Commande `point` lancée dès la toute première réponse d'une session | La taille de la conversation n'est pas encore lisible dans l'enregistrement : la commande répond d'enchaîner, sans passation. |
| 24 | 7 décembre. Projet d'exemple, étape prête à essayer, par le lanceur, modèle léger, ancien texte de réveil | La session neuve lit la note mais ne lance pas la reprise : « elle peut lancer des actions, et vous n'avez pas encore confirmé dans cette session ». |
| 25 | La même chose, texte de réveil enrichi (suite notée, question, qui a ouvert la session, date de l'accord), deux fois | Une fois même prudence (« la commande note que la passation est reprise »), une fois reprise seule en 14 secondes. |
| 26 | Le pilote s'arrête à l'étape à essayer et laisse une note ; Claude ouvert ensuite par le lanceur, modèle léger, deux fois | Reprise seule les deux fois. La session présente l'étape et constate d'elle-même que le projet d'exemple n'a pas d'application. |
| 27 | La même chose avec le modèle du poste | Reprise seule. La session présente l'étape et demande le verdict. |

Ce que le plugin en tire :
- la commande de reprise fait les contrôles elle-même et se relance sans dégât ; `appforge passation lire` montre la note sans rien changer ;
- le seuil s'adapte au poids de la session à son démarrage (D-45) ;
- le plugin affiche le geste « dossier de confiance », il n'y répond pas (D-51) ;
- la preuve admet les lectures que la session neuve fait d'elle-même, et compte la question de confiance comme un geste.
