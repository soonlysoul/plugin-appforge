# 02 — Mode headless (`claude -p`), limites d'usage, permissions

Notes de recherche du 2026-12-02. CLI locale inspectée : **Claude Code 2.1.334** (`/opt/claude-code/bin/claude`, release du 1er décembre 2026).
Sources : docs officielles `https://code.claude.com/docs/en/*.md` (récupérées ce jour), changelog officiel, `claude --help`, chaînes extraites du binaire 2.1.334, issues GitHub, dépôts tiers.
Convention : **[DOC]** = documentation officielle ; **[BIN]** = lu dans le binaire local 2.1.334 (non contractuel) ; **[TEST]** = exécuté localement ; **[ISSUE]/[TIERS]** = source non officielle.

> Avertissement méthodologique : aucune limite d'usage réelle n'a pu être déclenchée ici (session cloud, pas de login Pro/Max). Tout ce qui concerne la sortie exacte de `claude -p` *au moment* d'une limite vient de la doc, du binaire et d'issues — voir « Introuvable / incertain ».

---

## 0. Trois découvertes qui changent la conception de l'autopilot

1. **Claude Code sait déjà attendre le reset tout seul en `-p`** : variable `CLAUDE_CODE_RETRY_WATCHDOG=1` (« unattended sessions »), avec plafonds `..._MAX_USAGE_LIMIT_WAIT_MS` et `..._USAGE_LIMIT_RECHECK_MS`. La boucle bash n'a donc pas forcément besoin de parser un message puis de `sleep`. (§A.4)
2. **En interactif, la reprise automatique existe depuis v2.1.234** (« Continue automatically at usage limit », réglage `autoContinueAtUsageLimit`, défaut `true`) — mais **pas en `-p`** : « Background sessions and `-p` runs: the menu row isn't available ». (§A.1)
3. **Le code de sortie n'est pas fiable** pour détecter une limite : l'erreur API arrive comme `subtype:"success"` + `is_error:true`. Il faut lire le JSON. (§A.2)

---

## A. Limites d'usage (5 heures / hebdo)

### A.1 Interactif — textes exacts

**[DOC]** https://code.claude.com/docs/en/errors.md#youve-hit-your-session-limit

```text
You've hit your session limit · resets 3:45pm
You've hit your weekly limit · resets Mon 12:00am
You've hit your Opus limit · resets 3:45pm
You've hit your Sonnet limit · resets 3:45pm
```

> « Claude Code blocks further requests until the reset time shown in the message. The session and weekly limits are shared across all models, so switching models doesn't restore access. »

Avertissement avant la limite : `You've used 85% of your session limit · resets 3:45pm`.

**Attention, la doc est en retard sur le binaire.** Changelog **2.1.312 (27 oct. 2026)** : « Changed usage limit messages to call the 5-hour window the "5-hour limit" instead of the "session limit" ». **[BIN]** 2.1.334 :

```js
yze={five_hour:"5-hour limit",seven_day:"weekly limit",seven_day_opus:"Opus limit",
     seven_day_sonnet:"Sonnet limit",seven_day_overage_included:"Fable limit",overage:"usage credit limit"}
function Xt(e,n){return`You've hit your ${e}${n}`}        // n = " · resets <heure>"
// suffixe optionnel (flag serveur) : " · progress saved"
```

Donc en 2.1.312+ : `You've hit your 5-hour limit · resets 3:45pm` ; avant : `You've hit your session limit · resets …`. Le séparateur est `·` (U+00B7). L'heure peut porter un fuseau : `resets 5am (Asia/Tokyo)`, `resets 12am (Asia/Tokyo)` (issues #84690, #97975).

Lignes d'attente en bas de session (v2.1.234+) — **[DOC]** https://code.claude.com/docs/en/interactive-mode.md#wait-for-a-usage-limit-to-reset

```text
Usage limit reached · limit resets 3:45pm
Continuing automatically at 3:45pm · Esc to cancel
```

Puis `Continuing shortly · Esc to cancel`, puis dans la conversation `Usage limit reset · Continuing automatically`. Après veille > ~30 min : `Your usage limit has reset` / `Press enter to continue`. Arrêt après 3 reprises : `Automatic continue stopped after repeated usage-limit hits`. Annulation : ligne commençant par `Automatic continue cancelled`.

Cas où l'attente automatique ne démarre pas : reset à plus de 24 h (limite hebdo), sessions Remote Control / teammates, limite Opus/Sonnet alors qu'on tourne sur un autre modèle. Et jamais proposée pour : « **Background sessions and `-p` runs** », clés API / fournisseurs cloud, gateway sans login claude.ai.

Autres messages voisins (même page errors.md) à ne **pas** confondre :

| Texte | Sens |
|---|---|
| `API Error: Server is temporarily limiting requests (not your usage limit)` | throttle serveur, réessayé automatiquement depuis v2.1.199 |
| `API Error: Request rejected (429) · this may be a temporary capacity issue…` | limite d'une **clé API** / Bedrock / Vertex — signe qu'on n'est pas sur l'abonnement |
| `You've hit your monthly spend limit · raise it at https://claude.ai/settings/usage?…` | plafond des *usage credits* atteint ; peut finir par `· your session limit resets 3:45pm` |
| `You're out of usage credits. …` **[BIN]** / `out of extra usage · resets 9pm` **[TIERS, ancien]** | crédits épuisés |
| `Fable limit reached · continuing on Fable 5.1 uses usage credits, and the prompt to confirm went unanswered · nothing was sent · …` | consentement crédits non donné |
| `API Error: Rate limit reached` | forme générique (exemple de la doc StopFailure et de l'issue #79500) |
| `Credit balance is too low` | clé API Console sans crédit |

Formats historiques (non revérifiés, cités par les outils tiers) : `Claude AI usage limit reached|<epoch>` (2025, parsé par claude-auto-resume), `Claude usage limit reached. Your limit will reset at 3pm (Europe/Paris)`, `5-hour limit reached ∙ resets 3pm`. Changelog 2.0.51 (24 nov. 2025) : « Usage limit notifications now easier to understand ». → **Ne jamais reposer sur un seul regex texte.**

### A.2 `claude -p` — ce qui est émis

**Code de sortie.** **[DOC]** https://code.claude.com/docs/en/headless.md : « Claude Code exits with code 0 on success and a non-zero code when the run fails […] When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout. » SIGTERM → code **143**. Erreur interne → code 1 (changelog).
**[ISSUE]** https://github.com/anthropics/claude-code/issues/79500 (v2.1.49, fermée « not planned » le 22 nov. 2026 sans réponse d'Anthropic) : erreur de rate limit → **exit 0** avec

```json
{"type":"result","subtype":"success","is_error":true,
 "result":"API Error: Rate limit reached","stop_reason":"stop_sequence",
 "duration_ms":1219,"duration_api_ms":0,"total_cost_usd":0, ...}
```

Un commentaire (v2.1.233, stream-json, HTTP 403) montre `"terminal_reason":"api_error","api_error_status":403` et un exit non nul. → comportement du code de sortie **variable selon version/format** ; ne pas s'y fier.

**`--output-format text`** : le texte d'erreur (ex. `You've hit your 5-hour limit · resets 3:45pm`) est imprimé **sur stdout** comme résultat.

**`--output-format json`** — schéma `SDKResultMessage`, **[DOC]** https://code.claude.com/docs/en/agent-sdk/typescript.md#sdkresultmessage
- bras succès : `type:"result"`, `subtype:"success"`, `is_error` (bool), `api_error_status?: number|null`, `num_turns`, `result` (string), `stop_reason`, `total_cost_usd`, `usage`, `modelUsage`, `permission_denials[]`, `structured_output?`, `terminal_reason?`, `session_id`, `uuid`, `duration_ms`, `duration_api_ms`…
- bras erreur : `subtype` ∈ `"error_max_turns" | "error_during_execution" | "error_max_budget_usd" | "error_max_structured_output_retries"`, avec `errors: string[]` (pas de `result`).
- `api_error_status` : « the HTTP status code of the API error that terminated the conversation ». Pour une limite : **429**.
- `terminal_reason` ∈ `completed, max_turns, tool_deferred, aborted_streaming, aborted_tools, hook_stopped, stop_hook_prevented, background_requested, blocking_limit, rapid_refill_breaker, prompt_too_long, image_error, model_error, api_error, malformed_tool_use_exhausted, budget_exhausted, structured_output_retry_exhausted, tool_deferred_unavailable, turn_setup_failed`.
- **[BIN]** champs supplémentaires non documentés sur le résultat : `api_error_code`, `api_error_type`, `api_error_origin`, `api_error`.

**`--output-format stream-json --verbose`** (NDJSON) :
- `{"type":"rate_limit_event","rate_limit_info":{…},"uuid":…,"session_id":…}` — **[DOC]** https://code.claude.com/docs/en/agent-sdk/typescript.md#sdkratelimitevent : `status: "allowed" | "allowed_warning" | "rejected"`, `resetsAt?: number`, `utilization?: number`, `errorCode?: "credits_required"`, `canUserPurchaseCredits?`, `hasChargeableSavedPaymentMethod?`, `overageEnabled?` (v2.1.295+, sur `allowed_warning`).
- **[BIN]** le schéma réel 2.1.334 contient en plus : `rateLimitType` ∈ `five_hour | seven_day | seven_day_opus | seven_day_sonnet | seven_day_overage_included | overage`, `unifiedWindows.{five_hour,seven_day,seven_day_overage_included}.{utilization,resetsAt,status,surpassedThreshold}` (marqué `@internal`), `overageStatus` (`allowed|allowed_warning|rejected`), `overageResetsAt`, `overageDisabledReason` (`out_of_credits`, `org_level_disabled`, …), `isUsingOverage`, `overageInUse`, `surpassedThreshold`. Description interne : « resetsAt is unix epoch seconds » ; « A rejected window alone does not mean requests are refused; the top-level status says whether they are. »
- `{"type":"system","subtype":"api_retry","attempt":…,"max_retries":…,"retry_delay_ms":…,"error_status":429,"error":"rate_limit",…}` — **[DOC]** headless.md#handle-api-retries. Catégories `error` : `authentication_failed, oauth_org_not_allowed, account_on_hold, billing_error, rate_limit, overloaded, invalid_request, model_not_found, server_error, max_output_tokens, cloud_credential_error, unknown`.
- message `assistant` avec `error: "rate_limit"` (`SDKAssistantMessageError` ; « A 429 against your quota is `'rate_limit'` »).
- **[ISSUE]** #97975 (v2.1.267–2.1.284) : le transcript `.jsonl` contient un message synthétique avec `"error":"rate_limit","quotaLimits":{"status":"rejected","rateLimitType":"five_hour","resetsAt":1790175600,"lowPriorityRetryAfterSeconds":20}` — `resetsAt` (secondes epoch) concordait avec l'heure du texte dans 20 cas sur 20.
- Piège **[ISSUE]** (#49640, v2.1.74) : un `rate_limit_event` a pu être écrit au milieu d'une autre ligne NDJSON → parser ligne par ligne en tolérant les lignes invalides.

**Recette de détection recommandée (ordre de confiance)** :
1. stream-json : dernier `rate_limit_event` avec `rate_limit_info.status == "rejected"` → lire `resetsAt` (epoch s) et `rateLimitType`.
2. résultat : `is_error == true` et `api_error_status == 429` (ou `terminal_reason == "api_error"`).
3. texte de `result` : regex large `hit your .*limit|usage limit reached|limit reached` + `resets ([^·]+)` — en dernier recours seulement.
4. Jamais le seul code de sortie.

### A.3 Hooks

**[DOC]** https://code.claude.com/docs/en/hooks.md#stopfailure — `StopFailure` : « Runs instead of Stop when the turn ends due to an API error. Claude Code ignores the hook's output and exit code ». Matcher = type d'erreur (`rate_limit`, `billing_error`, `authentication_failed`, `server_error`, …). Entrée :

```json
{ "session_id": "abc123", "transcript_path": "…jsonl", "cwd": "…",
  "hook_event_name": "StopFailure", "error": "rate_limit",
  "error_details": "429 Too Many Requests",
  "last_assistant_message": "API Error: Rate limit reached" }
```

Pour une limite d'abonnement, `last_assistant_message` contient le texte affiché (`You've hit your session limit · resets 12am (Asia/Tokyo)`) ; **pas de champ `resets_at` ni `rate_limit_type`** (demande ouverte #97975, sans réponse). `StopFailure` n'a aucun contrôle de décision.

`Notification` (même page) — matchers utiles : `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled` (v2.1.234+, liés à l'attente **interactive**), `idle_prompt`, `permission_prompt`, `agent_completed`, `agent_needs_input`. « Claude Code doesn't send `idle_prompt` while it waits for a claude.ai usage limit to reset. »

Sans `--bare`, les hooks (réglages + plugins) s'exécutent en `-p`. En `-p`, un hook async encore actif à la fin est tué : « If your hook's work must outlive a `claude -p` session, start a fully detached process from it ».

### A.4 Attente intégrée en mode non surveillé : `CLAUDE_CODE_RETRY_WATCHDOG`

**[DOC]** https://code.claude.com/docs/en/errors.md#tune-retry-behavior et https://code.claude.com/docs/en/env-vars.md

| Variable | Effet |
|---|---|
| `CLAUDE_CODE_RETRY_WATCHDOG=1` | « Set to `1` in unattended sessions such as CI jobs to keep retrying `429` and `529` capacity errors past `CLAUDE_CODE_MAX_RETRIES`. » (v2.1.186+) |
| `CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS` | « the longest time in milliseconds one request waits for your plan's usage limit, such as the session or weekly limit, to reset. When the reset is further away than this cap, the request fails at once, unless usage credits have room or the API couldn't check them. » (v2.1.301+, défaut : pas de plafond) |
| `CLAUDE_CODE_RETRY_WATCHDOG_USAGE_LIMIT_RECHECK_MS` | re-vérifie si la limite a été levée avant l'heure ; 60000–10800000 ; « Checks are made only for a claude.ai subscription's session or weekly limit while usage credits aren't in use » (v2.1.305+) |
| `CLAUDE_CODE_RETRY_WATCHDOG_MAX_WAIT_MS` | plafond d'attente par requête sur 429/529 (v2.1.295+) |
| `CLAUDE_CODE_MAX_RETRIES` | défaut 10, plafonné à 15 ; à baisser pour échouer vite |

Le watchdog s'arrête (v2.1.239+) sur : plafond de dépense des crédits, crédits épuisés, en-tête `x-should-retry: false`. Changelog 2.1.239 : « now fails immediately on organization spend-limit and out-of-credits errors instead of waiting indefinitely ».

Deux architectures possibles pour l'autopilot :
- **(a) déléguer** : `CLAUDE_CODE_RETRY_WATCHDOG=1 CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS=21600000 claude -p …` → la requête attend le reset 5 h dans le même processus, échoue tout de suite si c'est la limite hebdo (reset trop loin). Pas de perte de contexte, pas de parsing.
- **(b) boucle externe** : laisser échouer, lire `resetsAt`, `sleep` jusqu'à `resetsAt + marge`, puis `claude -p --resume <session_id> "continue"`.
Une combinaison (a) + filet (b) pour la limite hebdo paraît la plus robuste.

### A.5 Lire le quota restant / l'heure de reset

- `/usage` (alias `/cost`, `/stats`) : « Show session cost, plan usage limits, and activity stats » — https://code.claude.com/docs/en/commands.md. Pas de sous-commande `claude usage` dans `claude --help` 2.1.334.
- **[TEST]** `claude -p "/usage" --output-format json` fonctionne sans appel modèle (exit 0, `num_turns:0`, `"local_command":"usage"`, `result` = texte). Ici le texte ne contenait que le coût de session (pas d'abonnement dans cet environnement).
- **[DOC]** `SDKUsageReport` (expérimental, Agent SDK v0.3.273+) : champ `usage_report` du message `assistant` qui livre `/usage` : `rate_limits.limits[]` = `{kind: "session"|"weekly_all"|"weekly_scoped", group, percent (0-100), resets_at (ISO 8601), scope, severity, is_active}` et `rate_limits.extra_usage = {is_enabled, monthly_limit, used_credits, utilization, currency}`. `rate_limits` est `null` si le token OAuth n'a pas le scope `user:profile`. https://code.claude.com/docs/en/agent-sdk/typescript.md#sdkusagereport
- Status line (interactif uniquement) : JSON stdin avec `rate_limits.five_hour.used_percentage`, `rate_limits.five_hour.resets_at`, `rate_limits.seven_day.used_percentage`, `rate_limits.seven_day.resets_at` (epoch secondes). « appears only for claude.ai Pro, Max, and Ultra subscribers […] only after the first API response in the session. Each window […] may be independently absent ». https://code.claude.com/docs/en/statusline.md#rate-limit-usage
- stream-json : les `rate_limit_event` (`allowed_warning`, `utilization`) donnent un signal d'approche de la limite.

### A.6 Outils tiers d'auto-reprise

| Outil | Détection | Attente | Pièges |
|---|---|---|---|
| **terryso/claude-auto-resume** (shell) **[TIERS, via DeepWiki — script non relu, 404 sur les URLs brutes]** | lance `claude -p 'check'`, cherche `Claude AI usage limit reached|<epoch>` | calcule `epoch - now`, compte à rebours, relance | format de 2025 **obsolète** ; consomme une requête sonde ; utilise `--dangerously-skip-permissions` |
| **frankbria/ralph-claude-code** `ralph_loop.sh` **[TIERS, lu]** | 4 couches : (1) exit 124 = timeout, pas une limite ; (2) `grep '"rate_limit_event"' | tail -1` puis `grep -qE '"status"\s*:\s*"rejected"'` ; (3) `tail -30` filtré (`"type":"user"`, `tool_result`, `tool_use_id` exclus) + `grep -qi "5.*hour.*limit\|limit.*reached.*try.*back\|usage.*limit.*reached"` ; (4) `grep -qi "out of extra usage"` | `read -t 30` puis **attente fixe de 60 min**, sans lire `resetsAt` | le regex texte (3) ne matche pas `You've hit your session limit` ; attente fixe ≠ heure réelle ; faux positifs historiques quand le texte d'un fichier lu contenait « limit » (d'où le filtrage) |
| **AnandChowdhary/continuous-claude** **[TIERS, README]** | non documenté ; `--error-threshold` = « consecutive non-rate-limit errors » | `--max-calls-per-hour` (auto-bridage), `--max-cost`, `--max-duration`, `--max-runs` | bridage local, ne lit pas le quota réel |
| ccusage | lit les `.jsonl` locaux pour estimer coût/blocs de 5 h | — | estimation, pas le compteur serveur (non revérifié ce jour) |
| claude-squad | gestionnaire tmux multi-sessions | — | pas de logique de limite trouvée (non revérifié) |
| Autres vus : `saaranshM/unsnooze`, `oguztecimer/claude-auto-continue`, `darrillaga/claude-auto` | non relus | | |

Leçons : préférer le signal structuré ; lire `resetsAt` ; ajouter une marge (1–2 min) ; distinguer timeout / limite / crédits ; borner le nombre de reprises ; la limite hebdo peut être à plusieurs jours.

### A.7 Risque de facturation silencieuse

1. **`ANTHROPIC_API_KEY`** — **[DOC]** https://code.claude.com/docs/en/authentication.md#authentication-precedence : ordre = fournisseurs cloud → `ANTHROPIC_AUTH_TOKEN` → `ANTHROPIC_API_KEY` → `apiKeyHelper` → `CLAUDE_CODE_OAUTH_TOKEN` → profils → OAuth `/login`. « **In non-interactive mode (`-p`), the key is always used when present.** » (en interactif, on demande une fois). ⇒ une clé dans l'environnement bascule tout l'autopilot en paiement à l'usage **sans avertissement**.
2. **`--bare`** : « bare mode doesn't use your subscription login » ; n'accepte que `ANTHROPIC_API_KEY`/`apiKeyHelper`, et saute hooks/plugins/skills. ⇒ **ne pas utiliser `--bare`** dans l'autopilot. La doc annonce : « `--bare` […] will become the default for `-p` in a future release » — à surveiller.
3. **Usage credits (ex-« extra usage »)** : s'ils sont activés sur le compte, les requêtes continuent au-delà de la limite et sont facturées. Pour Fable : « In non-interactive mode with the `-p` flag […] Claude Code never asks for consent. When a Fable request there would bill to usage credits, Claude Code bills it without asking. » https://code.claude.com/docs/en/model-config.md#fable-and-usage-credits
4. **Crédit Agent SDK séparé** : annoncé pour le 15 juin 2026 puis suspendu. Page d'aide (mise à jour du 7 oct. 2026) : « when you're signed in with your Claude plan, the Claude Agent SDK and `claude -p` still draw from your subscription limits ». https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
5. Mode auto : le classifieur est gratuit côté serveur, sauf derrière un gateway/proxy (avis sur stderr en `-p`). https://code.claude.com/docs/en/auto-mode-classifier-billing.md

**Garde-fous à coder dans le script** :
- avant chaque run : `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u ANTHROPIC_BASE_URL -u CLAUDE_CODE_USE_BEDROCK -u CLAUDE_CODE_USE_VERTEX -u CLAUDE_CODE_USE_FOUNDRY claude -p …` ; refuser de démarrer si un `apiKeyHelper` est configuré ;
- vérifier dans l'événement `system/init` le champ `apiKeySource` (**[TEST]** présent dans init 2.1.334 ; valeurs possibles non documentées) et abandonner s'il indique une clé ;
- surveiller `rate_limit_info.isUsingOverage` / `overageInUse` / `overageStatus` et arrêter si vrai ;
- demander à l'utilisateur de **désactiver les usage credits** dans claude.ai → Settings → Usage (seul verrou réel côté serveur) ; éviter `--model fable` ;
- `--max-budget-usd` est un plafond d'estimation locale au prix catalogue, pas un verrou de facturation.

---

## B. Mode headless — détails

Source principale : https://code.claude.com/docs/en/headless.md, https://code.claude.com/docs/en/cli-reference.md, `claude --help` 2.1.334.

**Drapeaux** (✔ = présent dans `--help` local) :
- `-p/--print` ✔ ; `--output-format text|json|stream-json` ✔ ; `--input-format text|stream-json` ✔ ; `--verbose` ✔ ; `--include-partial-messages` ✔ ; `--include-hook-events` ✔
- `--json-schema <schema>` ✔ → champ `structured_output` (absent si pas de sortie valide ; sous-type `error_max_structured_output_retries`)
- `--max-turns` : **[DOC]** cli-reference « Limit the number of agentic turns (print mode only). No limit by default » — **absent de `--help`** local (drapeau caché) → sous-type `error_max_turns`
- `--max-budget-usd` ✔ → `error_max_budget_usd` ; estimation client ; cumule avec `--resume`
- `-c/--continue` ✔ (`claude -p --continue` inclut les sessions `-p`), `-r/--resume <id|nom|chemin .jsonl>` ✔, `--session-id <uuid>` ✔, `--fork-session` ✔, `--no-session-persistence` ✔, `-n/--name` ✔
- `--permission-mode acceptEdits|auto|bypassPermissions|manual|dontAsk|plan` ✔ (`default` accepté, alias `manual`) ; `--permission-prompts host|none` ✔ (v2.1.259+) ; `--permission-prompt-tool` (doc) ; `--dangerously-skip-permissions` ✔ ; `--allow-dangerously-skip-permissions` ✔
- `--allowedTools` / `--disallowedTools` ✔ (syntaxe des règles) ; `--tools` ✔ (restreint les outils intégrés)
- `--settings <fichier|json>` ✔ ; `--setting-sources user,project,local` ✔ ; `--add-dir` ✔ ; `--mcp-config` ✔ ; `--strict-mcp-config` ✔
- `--append-system-prompt[-file]`, `--system-prompt[-file]` ✔ ; `--model` ✔ ; `--effort` ✔ ; `--fallback-model a,b` ✔ (modèle surchargé/indisponible — **pas** pour les limites d'usage)
- `--plugin-dir <chemin|.zip>` ✔ (répétable), `--plugin-url` ✔ ; `--agents` ✔ ; `--bare` ✔ ; `--restricted` ✔ ; `--safe-mode` ✔ ; `--disable-slash-commands` ✔
- Incompatibles avec `-p` : `--bg`, `--cloud <description>`.

**Chargement en `-p`** : « Without [`--bare`], `claude -p` discovers and loads them as an interactive session would » — hooks, skills, commandes, sous-agents, plugins installés, serveurs MCP, auto-mémoire, CLAUDE.md. « A `-p` session shows no workspace trust dialog and no per-server approval prompt. » L'événement `system/init` liste `plugins`, `plugin_errors`, `mcp_servers`, `mcp_server_errors`, `tools`, `skills`, `slash_commands`, `permissionMode` (**[TEST]**).

**Piège confiance du dossier** — https://code.claude.com/docs/en/permissions.md#what-runs-before-you-trust-a-folder : en `-p` dans un dossier jamais « trusted », les hooks du projet tournent, **mais** « `permissions.allow` rules and `additionalDirectories` in `.claude/settings.json` : Not used. Claude Code prints a `this workspace has not been trusted` warning to stderr ». ⇒ passer les règles par `--allowedTools`/`--settings`, ou faire accepter la confiance une fois en interactif (`projects["<path>"].hasTrustDialogAccepted` dans `~/.claude.json`).

**Skills en `-p`** : « User-invoked skills and custom commands work. Include `/skill-name` in the prompt string and Claude Code expands it before running. » Skills de plugin : `/plugin-name:skill-name` (https://code.claude.com/docs/en/skills.md). Donc `claude -p "/monplugin:maskill args"` est supporté par la doc. Non supporté : skills venant de serveurs MCP ; commandes TUI (`/login`). `/usage`, `/model x`, `/config key=value`, `/mcp` fonctionnent.

**Stop hook en `-p`** : s'exécute ; plafond de 8 continuations consécutives (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`) ; `terminal_reason` peut valoir `stop_hook_prevented` / `hook_stopped`.

**Reprise** : `session_id=$(claude -p "…" --output-format json | jq -r '.session_id')` puis `claude -p "…" --resume "$session_id"`. « When you resume with `-p`, Claude Code doesn't restore any other stored permission mode » ⇒ **repasser `--permission-mode` à chaque invocation**. Tour interrompu (SIGTERM) : non repris par défaut ; `CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1` pour le continuer. Préférer SIGINT pour terminer proprement un tour.

**Divers** : stdin plafonné à 10 MB ; « no stdin data received in 3s » → rediriger `< /dev/null` ; `--settings` invalide ignoré silencieusement en `-p` ; sortie json = dernier résultat seulement si du travail d'arrière-plan relance un tour.

---

## C. Permissions pour du travail long non surveillé

### C.1 Modes — https://code.claude.com/docs/en/permission-modes.md

| Mode | Sans demander | Usage |
|---|---|---|
| `default` (UI « Manual », alias `manual`) | lectures dans les répertoires de travail, commandes read-only | travail sensible |
| `acceptEdits` | + éditions de fichiers et `mkdir`, `touch`, `mv`, `cp`… | itération relue |
| `plan` | lectures (+ commandes approuvées par le classifieur) | exploration |
| `auto` | « Everything, with background safety checks » (classifieur) | tâches longues |
| `dontAsk` | lectures + outils pré-approuvés ; tout ce qui demanderait est **refusé** | CI verrouillée |
| `bypassPermissions` | tout | conteneurs/VM isolés uniquement |

- **Démarrage en `-p`** : « `claude -p` or the Agent SDK → `default` » (v2.1.302+). En Manual sans hôte de permission, « a call that needs approval is denied ».
- **`auto` : disponible sur « All plans »** (donc Pro/Max), modèles Opus 4.6+/Sonnet 4.6+/Haiku 5.5/Fable sur l'API Anthropic ; utilisable en `-p` : `claude -p "…" --permission-mode auto --permission-prompts none` (exemple officiel). `defaultMode: "auto"` **ne prend pas effet** depuis `.claude/settings.json` ni `.claude/settings.local.json` (seulement `~/.claude/settings.json`, `--settings`, ou le drapeau). Seuils : 3 blocages d'affilée / 20 au total → en `-p` « the action doesn't run and Claude keeps working. Claude Code doesn't stop the run. » En auto, un `Bash` nu dans `--allowedTools` est ignoré (règle large).
- `--permission-prompts none` (ou `permissions.denyInsteadOfPrompting: true`) : tout ce qui demanderait est refusé, `AskUserQuestion` est retiré ; refus listés dans `permission_denials` et messages `permission_denied`.
- **Aucun mode n'auto-approuve** : règles `ask` explicites, `AskUserQuestion`, suppressions `rm`/`rmdir` de chemins critiques, etc. Les règles `deny` s'appliquent même en `bypassPermissions`.
- `bypassPermissions` depuis les fichiers projet : ignoré.

### C.2 Règles — https://code.claude.com/docs/en/permissions.md

- Format `Tool` ou `Tool(specifier)` ; évaluation **deny → ask → allow**, première correspondance ; « An allow rule can't carve an exception out of a deny rule ». Un `deny` sur un nom nu retire l'outil du contexte.
- Bash : `Bash(npm run build)` exact ; `Bash(npm run *)` (l'espace avant `*` compte : `Bash(ls *)` ≠ `Bash(ls*)`) ; `:*` final équivalent. Opérateurs `&&`, `||`, `;`, `|`, `&`, sauts de ligne : chaque sous-commande doit être autorisée. Wrappers retirés avant comparaison : `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`. Non retirés : `npx`, `docker exec`, `devbox run`…
- **Limites des deny Bash** : « a deny or ask rule covers the invocation Claude usually produces and isn't a security boundary around the program ». `Bash(curl *)` n'arrête pas `/usr/bin/curl …` ni `sh -c 'curl …'` ; `Bash(rm *)` n'arrête pas `/bin/rm`, `bash -c 'rm …'` ; `Bash(git push *)` n'arrête pas `git -C . push`. « Bash permission patterns that try to constrain command arguments are fragile. »
- Fichiers : `Read(./.env)`, `Read(./secrets/**)`, `Read(~/.ssh/**)`, `Edit(/src/**/*.ts)` ; syntaxe gitignore ; `//abs`, `~/home`, `/relatif-à-la-source-de-réglage`, `./cwd`. Un deny `Read` bloque aussi Edit/Write sur ce chemin ; `.claudeignore` n'a aucun effet ; un script Python/Node lancé par Bash peut toujours lire le fichier → sandbox.
- `WebFetch(domain:example.com)`, `WebFetch(domain:*.example.com)`.
- MCP : `mcp__<server>`, `mcp__<server>__*`, `mcp__<server>__<tool>` ; serveur de plugin : `mcp__plugin_<plugin>_<server>__*`.
- `permissions.defaultMode`, `permissions.additionalDirectories` (accès fichiers, pas configuration), `permissions.blockReadsOutsideWorkingDirectories`, `permissions.blockWritesOutsideWorkingDirectories` (v2.1.314+), `permissions.disableBypassPermissionsMode: "disable"`.
- **Précédence des réglages** (https://code.claude.com/docs/en/settings.md#settings-precedence) : managed → ligne de commande (`--settings`) → `.claude/settings.local.json` → `.claude/settings.json` → `~/.claude/settings.json`. Les listes de règles **fusionnent** ; un deny à n'importe quel niveau gagne.
- Un plugin **ne peut pas** livrer de règles de permission via un settings.json de plugin (non trouvé dans plugins/components) ; il peut livrer des hooks (`PreToolUse`, `PermissionRequest`) et les `allowed-tools` d'un skill.

### C.3 Sandbox Linux — https://code.claude.com/docs/en/sandboxing.md

- Dépendances : `sudo apt-get install bubblewrap socat`. Ubuntu : profil AppArmor pour `bwrap` éventuellement requis.
- Défauts : écriture = répertoire de travail + temp + répertoires ajoutés ; lecture = presque toute la machine (y compris `~/.ssh`) → ajouter `filesystem.denyRead` ; réseau = via proxy, `network.allowedDomains` vide au départ.
- Clés : `sandbox.enabled`, `sandbox.autoAllowBashIfSandboxed`, `sandbox.allowUnsandboxedCommands` (mettre `false` : sinon Claude peut réessayer hors sandbox via `dangerouslyDisableSandbox`), `sandbox.failIfUnavailable` (sinon exécution **sans sandbox** si bwrap manque), `sandbox.excludedCommands`, `sandbox.filesystem.{allowWrite,denyWrite,denyRead,allowRead}`, `sandbox.network.{allowedDomains,deniedDomains,strictAllowlist}`.
- Hôte hors liste : `dontAsk` et `auto` → refusé ; Manual/acceptEdits → prompt (donc refus en `-p`).
- Ne couvre pas Read/Edit/Write/WebFetch intégrés (règles de permission), ni les processus de hooks/mods. Limites : pas d'inspection TLS (domain fronting), `github.com` large = voie d'exfiltration.

### C.4 Configuration recommandée (synthèse personnelle à partir des docs)

```bash
env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN \
  CLAUDE_CODE_RETRY_WATCHDOG=1 \
  CLAUDE_CODE_RETRY_WATCHDOG_MAX_USAGE_LIMIT_WAIT_MS=21600000 \
claude -p "$PROMPT" --resume "$SID" \
  --output-format stream-json --verbose \
  --permission-mode auto --permission-prompts none \
  --settings "$AUTOPILOT_SETTINGS" --max-turns 200 < /dev/null
```

`$AUTOPILOT_SETTINGS` (fichier hors dépôt) :

```json
{
  "permissions": {
    "deny": ["Read(~/.ssh/**)", "Read(~/.aws/**)", "Read(./.env)", "Read(./.env.*)",
             "Bash(git push *)", "Bash(sudo *)", "Bash(curl *)", "Bash(wget *)"],
    "allow": ["Bash(npm run *)", "Bash(npm test *)", "Bash(git add *)", "Bash(git commit *)"],
    "blockWritesOutsideWorkingDirectories": true
  },
  "sandbox": {
    "enabled": true, "autoAllowBashIfSandboxed": true,
    "allowUnsandboxedCommands": false, "failIfUnavailable": true,
    "filesystem": { "denyRead": ["~/.ssh", "~/.aws", "~/.gnupg"] },
    "network": { "allowedDomains": ["registry.npmjs.org"] }
  }
}
```

Variante sans classifieur : `--permission-mode dontAsk` + liste `allow` exacte + sandbox auto-allow (déterministe, mais Claude bute sur tout ce qui n'est pas listé). `--dangerously-skip-permissions` : seulement en conteneur/VM, utilisateur non root. Les deny Bash ci-dessus sont des garde-fous d'intention ; la vraie frontière est la sandbox.

---

## D. Outil « Artifact »

- **Oui, il existe dans la CLI** : outil intégré `Artifact` — « Publishes an HTML or Markdown file to claude.ai as an artifact: a private, interactive page » (https://code.claude.com/docs/en/tools-reference.md). Page dédiée : https://code.claude.com/docs/en/artifacts.md. URL `https://claude.ai/code/artifact/<uuid>`, commande `/artifacts`, `Ctrl+]`.
- Conditions : plan Pro/Max/Ultra/Team/Enterprise ; session `/login` claude.ai (pas de clé API, gateway, Bedrock/Vertex/Foundry) ; v2.1.281+.
- **« Off by default in the Agent SDK, the GitHub Action, and MCP-server contexts, when you run Claude Code with `-p` from your own terminal or scripts, and when `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` is set. »** ⇒ l'autopilot `-p` **n'a pas l'outil**. **[TEST]** : la liste `tools` de `system/init` en `-p` ici ne contient pas `Artifact`.
- Désactivation : `"enableArtifact": false`, `CLAUDE_CODE_DISABLE_ARTIFACT=1`, ou `Artifact` dans `permissions.deny`. Aucun réglage documenté ne le **ré-active** en `-p`.
- Plugin officiel **project-artifact** (`anthropics/claude-plugins-official`, `plugins/project-artifact/skills/project-artifact/SKILL.md`) : « Publish with the Artifact tool. Call `Artifact` with `file_path` = the HTML, `favicon` = …, `label` = …, and — on a refresh — `url` = the config's recorded artifact URL ». Note headless du skill : « the Artifact tool is not available in non-interactive (`claude -p`) sessions […] build the page, save it where the caller asked, and report that publishing needs an interactive session — don't improvise another publishing path. »
- **Détection à l'exécution** : (1) côté script, lire `tools` dans l'événement `system/init` du stream-json ; (2) côté skill, instruction du type « si l'outil `Artifact` figure dans ta liste d'outils, publie ; sinon écris le HTML en local et signale-le » — la doc décrit ce repli comme comportement natif (« Claude writes a local HTML file or says it cannot publish instead ») ; (3) `ToolSearch` ne sert que pour les outils différés (MCP) : ne pas s'en servir comme test fiable d'un outil intégré.

---

## E. Processus d'arrière-plan

Sources : https://code.claude.com/docs/en/tools-reference.md#background-commands, headless.md#background-tasks-at-exit.

- Bash `run_in_background: true` pour serveurs de dev / watch builds ; `/tasks` pour lister/arrêter (interactif) ; outil `Monitor` (échéance 5 min par défaut, max 30 min, **max 10 min en `-p`** à prompt unique) ; `TaskStop`.
- **En `-p`, limite de durée** (v2.1.285+) : commande d'arrière-plan = 30 min par défaut (max 2 h) ; « In a run with the `-p` flag whose prompt you pass as text […] both defaults are 10 minutes ». Relever avec `BASH_DEFAULT_TIMEOUT_MS` (> 600000) et `BASH_MAX_TIMEOUT_MS`. Message d'arrêt : `Background command "<description>" was stopped after reaching its background time limit`.
- **Fin de run** : « a `claude -p` run can stay open to wait for background work » ; pour une commande lancée par la conversation principale, « the run waits until the command exits or reaches its time limit. Claude then takes one more turn ». Plafond d'attente 10 min pour le reste (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`, `0` = sans plafond). Sur stderr : ligne commençant par `Waiting for background work to finish`.
- **Survie entre invocations : non.** Les tâches d'arrière-plan appartiennent au processus `claude` ; sur SIGTERM « Claude Code terminates the process tree of any Bash command that is still running ». Un serveur de dev lancé en `run_in_background` **bloque** la sortie du run `-p` jusqu'à sa limite de temps puis est arrêté. ⇒ le serveur de dev doit être lancé **par le script autopilot** (ou `setsid nohup … &` détaché), pas par Claude ; Claude le sonde ensuite par `curl`/logs.
- `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` ou `--bare` : pas d'arrière-plan.
- Checkpointing (https://code.claude.com/docs/en/checkpointing.md) : suit les éditions des outils fichiers, 100 derniers checkpoints, `/rewind` interactif ; ne couvre pas les effets de Bash. En `-p`, s'appuyer sur **git** (commit par itération) plutôt que sur `/rewind`.
- Planification : `/loop`, `CronCreate`, `ScheduleWakeup` sont liés à la session ; alternatives : tâches planifiées Desktop, routines cloud, cron système (https://code.claude.com/docs/en/scheduled-tasks.md). Sessions d'arrière-plan `claude --bg` / `claude agents|attach|logs|stop` : autre voie que `-p` (non approfondie).

---

## F. Notifications bureau

- Hook `Notification` + `notify-send` — exemple officiel Linux (https://code.claude.com/docs/en/hooks-guide.md) : `"command": "notify-send 'Claude Code' 'Claude Code needs your attention'"` ; paquet `libnotify-bin` ; « `notify-send` needs a desktop notification daemon, which headless servers, SSH sessions, and most containers don't have ».
- Réglage `preferredNotifChannel` : `auto` (défaut : notification seulement dans iTerm2/Ghostty/Kitty), `terminal_bell`, `iterm2`, `iterm2_with_bell`, `kitty`, `ghostty`, `notifications_disabled`. Les hooks tournent même si les notifications sont coupées.
- Outil `PushNotification` (bureau local ; push téléphone via Remote Control) — présent dans la liste d'outils `-p` **[TEST]**.
- En `-p`, les types `permission_prompt`/`idle_prompt` relèvent de l'interactif ; pour l'autopilot, le plus simple et sûr est que **le script bash appelle `notify-send` lui-même** (limite atteinte, reprise, fin, erreur), avec repli silencieux si `notify-send` ou `$DISPLAY`/`$DBUS_SESSION_BUS_ADDRESS` manquent (cron, SSH). Hooks utiles en complément : `StopFailure` (matcher `rate_limit`), `Stop`, `SessionEnd`.

---

## Introuvable / incertain

1. **Sortie exacte de `claude -p` 2.1.334 lors d'une vraie limite 5 h / hebdo** (texte de `result`, `subtype`, code de sortie, présence du `rate_limit_event` `rejected`) : **non observée**. Reconstitué depuis doc + binaire + issues (#79500 sur v2.1.49, #97975 sur 2.1.267–284). À valider sur un compte Pro/Max réel avant de figer le parseur.
2. **Code de sortie sur limite** : contradictoire (doc « non-zero when the run fails » vs issue #79500 exit 0, fermée sans réponse). Considérer comme indéterminé.
3. **`rateLimitType`, `overageStatus`, `isUsingOverage`, `unifiedWindows`** : présents dans le binaire et des SDK tiers, **absents de la référence TypeScript officielle** (qui ne liste que `status`, `resetsAt`, `utilization`, `errorCode`, `canUserPurchaseCredits`, `hasChargeableSavedPaymentMethod`, `overageEnabled`). Peuvent changer sans préavis. Unité de `resetsAt` : secondes epoch (binaire + issue), non écrite dans la doc publique.
4. **Libellé actuel** « 5-hour limit » (changelog 2.1.312 + binaire) vs « session limit » (errors.md, toujours affiché dans la doc) : les deux doivent être acceptés. Le suffixe ` · progress saved` dépend d'un flag serveur.
5. **`CLAUDE_CODE_RETRY_WATCHDOG` avec un abonnement Pro/Max en `-p`** : documenté, mais non testé ; ce qui est émis sur stdout pendant l'attente (événements `api_retry` ?) n'est pas décrit pour une limite d'usage. `..._MAX_USAGE_LIMIT_WAIT_MS` n'apparaît que dans errors.md, pas dans env-vars.md.
6. **`/usage` en `-p` pour un abonné** : le champ `usage_report` (limites + `resets_at`) est documenté côté SDK ; le test local n'a rendu que le coût (pas d'abonnement ici). Type « experimental ». Une issue (#87983, non lue) évoque des échecs intermittents de `claude -p /usage --output-format json`.
7. **Status line `rate_limits` hors interactif** : aucun moyen documenté de l'obtenir en `-p`.
8. **Usage credits hors Fable en `-p`** : la doc ne dit explicitement « bills it without asking » que pour Fable ; pour les autres modèles, le fait que les crédits activés soient consommés automatiquement après la limite est déduit (messages `Now using usage credits`, champs `isUsingOverage`) — non confirmé par une phrase officielle. Pas trouvé de réglage CLI « ne jamais utiliser les crédits » : le seul verrou identifié est de les désactiver sur claude.ai.
9. **Valeurs de `apiKeySource`** dans `system/init` : champ observé, valeurs non documentées.
10. **claude-auto-resume (terryso)** : script non relu (404 sur les chemins essayés) ; description via DeepWiki. **ccusage, claude-squad, unsnooze, claude-auto-continue** : non revérifiés ce jour. **continuous-claude** : la détection des limites n'est pas décrite dans le README.
11. Issues GitHub lues via le rendu web (pas d'accès API) ; `claudeissues.com` inaccessible depuis cette session (hôte hors liste réseau) — #86272, #84690, #57096, #49640, #87983 connues seulement par leurs titres/extraits de recherche.
12. **Réactiver `Artifact` en `-p`** : « off by default » suggère qu'un opt-in existe (Agent SDK), mais aucun drapeau/réglage CLI documenté trouvé ; le plugin officiel affirme que ce n'est pas disponible.
13. **Notification hooks en `-p`** : quels types se déclenchent réellement en non interactif n'est pas précisé.
14. Disponibilité du mode `auto` : « All plans », mais Anthropic peut le couper côté serveur ; dans ce cas la session démarre en Manual → en `-p`, refus en série. Vérifier `permissionMode` dans `system/init`.
