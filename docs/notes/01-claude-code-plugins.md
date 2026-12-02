# Notes 01 — Claude Code plugins (state of the docs on 2026-12-02)

Sources: official docs at `https://code.claude.com/docs/en/` (index `https://code.claude.com/docs/llms.txt`), fetched 2026-12-02 as `.md`,
plus the local CLI **`claude 2.1.334`** (`/opt/node22/bin/claude`) and two live probes with `claude -p --plugin-dir`.
Tags: **[DOC]** = quoted/paraphrased from docs, **[CLI]** = seen in local `--help`, **[TEST]** = observed by running the local CLI.

URL abbreviations (`D` = `https://code.claude.com/docs/en`):

| Abbrev | URL |
| :- | :- |
| MANIFEST | D/plugins/manifest-reference |
| COMPONENTS | D/plugins/components |
| CREATE | D/plugins/create |
| MKT-REF | D/plugins/marketplace-reference |
| MKT-CREATE | D/plugins/create-marketplace |
| PUBLISH | D/plugins/publish |
| LOADING | D/plugins/loading |
| PCLI | D/plugins/cli-reference |
| INSTALL | D/plugins/install |
| SECURITY | D/plugins/security |
| EVALS | D/plugin-evals |
| SKILLS | D/skills |
| AGENTS | D/sub-agents |
| HOOKS | D/hooks |
| HOOKS-GUIDE | D/hooks-guide |
| MCP | D/mcp |
| MEMORY | D/memory |
| HEADLESS | D/headless |
| OUTSTYLES | D/output-styles |

**The docs were reorganised.** Old URLs still answer 200 but serve the new pages: `/plugins` = plugins/overview, `/plugins-reference` = plugins/manifest-reference,
`/plugin-marketplaces` = plugins/create-marketplace, `/discover-plugins` = plugins/install, `/slash-commands` = skills (byte-identical content).

---

## 1. Skills vs slash commands, layout, plugin.json, SKILL.md

### 1.1 Slash commands are now skills
[DOC SKILLS] "**Custom commands have been merged into skills.** Your existing `.claude/commands/` files keep working. Claude can invoke them without you typing the command."
[DOC COMPONENTS] "Commands are the older format, and skills supersede them for new work. ... Keep `commands/` for files you're moving over from `.claude/commands/`."
"Command files take the same frontmatter as skills." (SKILLS: a command file accepts the same fields "except `name` and `paths`".)

### 1.2 Standard layout [DOC MANIFEST#standard-layout]

| Component | Default location | Notes |
| :- | :- | :- |
| Manifest | `.claude-plugin/plugin.json` | Optional. Only `plugin.json` goes in `.claude-plugin/` ("Components saved there don't load") |
| Skills | `skills/<name>/SKILL.md` | A plugin with `SKILL.md` at its root, no `skills/`, no `skills` key loads as a single skill |
| Commands | `commands/*.md` | Legacy. Subdirectory adds a segment: `commands/db/migrate.md` -> `/my-plugin:db:migrate` |
| Agents | `agents/*.md` | Recursive; subfolders become part of the name (`my-plugin:review:security`) |
| Hooks | `hooks/hooks.json` | |
| MCP servers | `.mcp.json` | |
| LSP servers | `.lsp.json` | |
| Output styles | `output-styles/*.md` | |
| Workflows | `workflows/*.js` | |
| Themes | `themes/*.json` | |
| Monitors | `monitors/monitors.json` | |
| Executables | `bin/` | On the Bash tool's `PATH` while the plugin is enabled |

`scripts/` is only a convention ("not something Claude Code looks for").
"A `CLAUDE.md` at the plugin root isn't loaded as context, and `claude plugin validate` warns when it finds one. To include instructions that load into Claude's context, put them in a skill."

```text
deploy-tools/
├── .claude-plugin/plugin.json
├── skills/deploy/SKILL.md
├── commands/status.md
├── agents/reviewer.md
├── hooks/hooks.json
├── monitors/monitors.json
├── output-styles/terse.md
├── themes/dracula.json
├── workflows/release-audit.js
├── bin/deploy-tool
├── scripts/format.sh
├── .mcp.json
└── .lsp.json
```

### 1.3 plugin.json [DOC MANIFEST#fields]
"The manifest is optional." "`name` is the only required key." Unknown top-level keys are stripped (validate warns); unknown keys inside `userConfig` options,
`channels` entries, `lspServers` configs, `monitors` entries are errors.

Top-level fields: `$schema`, **`name`** (required, kebab-case, no spaces/`@`/`:`), `displayName`, `version`, `description`, `author` {`name` required, `email`, `url`},
`homepage`, `repository`, `license`, `keywords`, `metadata`, `icon`, `documentationUrl`, `supportUrl`, `privacyPolicyUrl`, `termsOfServiceUrl` (directory listing only),
`defaultEnabled` (default `true`), `engines` (`{"claude-code": ">=2.1.400"}`, needs v2.1.323+), `dependencies`, `network` (`{"hosts": [...]}`, informational, v2.1.328+),
`userConfig`, `types`, `channels`, `skills`, `commands`, `agents`, `hooks`, `mcpServers`, `lspServers`, `outputStyles`, `workflows`,
`experimental` { `themes`, `monitors`, `evals` }.

Reserved names: starting with `claude-`, `anthropic-`, `anthropics-`, `cc-plugin-` = **error**; containing `claude`/`anthropic` as a whole word elsewhere = warning.

Component path rules: every path relative to plugin root and **must start with `./`**; must stay inside the root and exist.
How keys combine with defaults:
- **Replace** the default: `commands`, `agents`, `outputStyles`, `workflows`, `experimental.themes`, `experimental.monitors`
- **Add** to the default: `skills`
- **Merge**: `hooks`, `mcpServers`, `lspServers`

Full example from the docs:
```json
{
  "name": "deploy-tools",
  "displayName": "Deploy Tools",
  "version": "1.2.0",
  "description": "Deployment commands, a review agent, and a status monitor",
  "author": { "name": "Example Team", "email": "dev@example.com", "url": "https://example.com" },
  "homepage": "https://example.com/docs/deploy-tools",
  "repository": "https://github.com/example/deploy-tools",
  "license": "MIT",
  "keywords": ["deployment", "ci"],
  "defaultEnabled": true,
  "dependencies": ["secrets-vault"],
  "metadata": { "catalogId": "cat-123" },
  "skills": ["./extra-skills/"],
  "commands": {
    "status": { "source": "./commands/status.md", "description": "Show the current deployment status" },
    "about": { "content": "Explain what the deploy-tools plugin provides.", "description": "Describe this plugin" }
  },
  "agents": ["./agents/reviewer.md"],
  "hooks": "./config/extra-hooks.json",
  "mcpServers": { "deploy-api": { "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/server.js"] } },
  "lspServers": "./.lsp.json",
  "outputStyles": "./styles/",
  "experimental": { "themes": "./themes/", "monitors": "./config/monitors.json" },
  "userConfig": {
    "api_token": { "type": "string", "title": "API token", "description": "Token for the deployment API", "sensitive": true }
  }
}
```

`version` semantics (important): "Setting it pins the plugin to that version until you change it". See section 7.3.

### 1.4 Namespacing [DOC COMPONENTS, SKILLS#how-a-skill-gets-its-command-name]
- Skill: `/<plugin>:<directory>` — `skills/review/SKILL.md` in `my-plugin` -> `/my-plugin:review`. Frontmatter `name` replaces only the last segment (`name: fancy` -> `/my-plugin:fancy`).
  "The bare `/fancy` also invokes the skill unless another command already uses that name."
- Agent: `<plugin>:<name>`, invoked explicitly with `@agent-my-plugin:security-reviewer`; `claude --agent my-plugin:security-reviewer`.
- MCP server: `plugin:<plugin>:<server>` in `/mcp`; tools `mcp__plugin_<plugin>_<server>__<tool>`.
- Output style: `<plugin>:<name>`.
- Model-side invocation in eval graders: `"skill": "plugin-name:skill-name"` (EVALS).

### 1.5 SKILL.md frontmatter [DOC SKILLS#frontmatter-reference]
"All fields are optional. Only `description` is recommended." Unknown fields are silently ignored. Frontmatter is read only if `---` is the file's first line.

| Field | Meaning |
| :- | :- |
| `name` | Command name; defaults to directory name |
| `description` | What/when. `description` + `when_to_use` truncated at **1,536 characters** in the skill listing |
| `when_to_use` | Extra trigger context, appended to description |
| `argument-hint` | e.g. `[issue-number]` |
| `arguments` | Named positional args for `$name` substitution |
| `disable-model-invocation` | `true` = only the user can run it; also prevents preloading into subagents |
| `user-invocable` | `false` = hidden from `/` menu, only Claude invokes it |
| `allowed-tools` | Tools pre-approved **during the turn that invokes the skill** (grant clears at the next user message). Does not restrict tools |
| `disallowed-tools` | Tools removed while the skill is active |
| `model` | Model for the turn when run with `/name`; `inherit` allowed. With `context: fork`, the fork's model |
| `effort` | `low`/`medium`/`high`/`xhigh`/`max` |
| `context` | `fork` = run in a subagent |
| `agent` | Subagent type for `context: fork` (default `general-purpose`; `Explore`, `Plan`, or a custom agent) |
| `background` | Only with `context: fork`. Default `true` (fork runs in background); `false` = wait for the result |
| `hooks` | Hook definitions scoped to the skill (support `once`) |
| `paths` | Glob patterns for files that activate the skill |
| `shell` | `bash` (default) or `powershell` for `!` commands |
| `metadata`, `license`, `compatibility` | Accepted, not acted on |

Substitutions [DOC SKILLS#available-string-substitutions]: `$ARGUMENTS`, `$ARGUMENTS[N]`, `$N` (0-based), `$name`,
`${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}`, `${CLAUDE_SKILL_DIR}` ("For plugin skills, this is the skill's subdirectory within the plugin, not the plugin root"),
`${CLAUDE_PROJECT_DIR}`, `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` ("Substituted only in plugin skills").
If no placeholder receives the arguments, Claude Code appends `ARGUMENTS: <value>`.
These variables are substituted in the Markdown body and in Bash rules of `allowed-tools`:
```yaml
---
name: render-chart
description: Render a chart from a CSV file
allowed-tools: Bash("${CLAUDE_SKILL_DIR}/scripts/render.sh" *)
---
Run `"${CLAUDE_SKILL_DIR}/scripts/render.sh" <csv-file>` to render the chart.
```
**Caveat [DOC MANIFEST]**: "The variables aren't present in the environment of commands Claude runs through the Bash tool" — write `${...}` in the Markdown body so it is substituted inline.

Dynamic context injection: `` !`<command>` `` inline and ` ```! ` fenced blocks run **before** the content reaches Claude; output replaces the placeholder.
- Runs in the session's current working directory, 2-minute Bash timeout, stderr merged into stdout.
- "A failed command aborts the entire skill invocation" (non-zero exit; append `|| true` when needed).
- Never prompts: outside auto mode, a command whose permission check is not "allow" aborts the invocation -> pre-approve with `allowed-tools`.
- `PreToolUse` hooks do not fire for them; use the `PreSkillShellCommand` event.

Supporting files: any files beside `SKILL.md` (`reference.md`, `examples.md`, `scripts/helper.py`); reference them from `SKILL.md` so Claude loads them on demand.

Lifecycle: rendered `SKILL.md` enters the conversation once and stays; not re-read on later turns. After auto-compaction, the most recent invocation of each skill is re-attached
(first 5,000 tokens each, 25,000 tokens combined budget).

`context: fork` [DOC SKILLS#run-skills-in-a-subagent]: the subagent "doesn't see your conversation history"; the skill content is the prompt. Runs in the **background by default**
(set `background: false` to wait). Claude Code always waits in `-p` / Agent SDK. A backgrounded fork has the narrower background-subagent tool set.

### 1.6 Plugin path variables [DOC MANIFEST#environment-variables]

| Variable | Resolves to |
| :- | :- |
| `${CLAUDE_PLUGIN_ROOT}` | Absolute path of the installed version. Changes on update — "don't write state there" |
| `${CLAUDE_PLUGIN_DATA}` | `~/.claude/plugins/data/<id>/`, created on first reference, kept across updates, deleted on uninstall from the last scope (unless `--keep-data`). `<id>` = plugin id with non `[A-Za-z0-9_-]` replaced by `-` (`my-plugin@my-marketplace` -> `my-plugin-my-marketplace`) |
| `${CLAUDE_PROJECT_DIR}` | Project root |

| Component | Fields where `${...}` resolves | Exported to the process |
| :- | :- | :- |
| Hook commands | `command`, `args` | `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_OPTION_<KEY>` |
| Monitor commands | `command` | Not exported |
| MCP stdio servers | `command`, `args`, `env` | the three path variables |
| MCP http/sse/ws | `url`, `headers`, `headersHelper` | n/a |
| LSP servers | `command`, `args`, `env`, `workspaceFolder` | the three path variables |
| Skill/command/agent content | Markdown body | n/a |

[TEST] With `--plugin-dir`, a hook saw `CLAUDE_PLUGIN_DATA=/root/.claude/plugins/data/tp-probe-inline` (id = `<name>@inline`).

---

## 2. hooks/hooks.json, events, matchers, types

### 2.1 File format [DOC COMPONENTS#hooks, MANIFEST#hooks, HOOKS#reference-scripts-by-path]
The file wraps the event map in a top-level `"hooks"` key (optional top-level `"description"`). "A file that contains only the event map, without that wrapper, fails to load."
An **inline** `hooks` object in `plugin.json` is the event map itself, with no wrapper. Both `hooks/hooks.json` and the manifest key load (merged).

```json
{
  "description": "Automatic code formatting",
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "${CLAUDE_PLUGIN_ROOT}/scripts/format.sh",
            "args": [],
            "timeout": 30
          }
        ]
      }
    ]
  }
}
```
Shell form (no `args`) must quote: `"command": "\"${CLAUDE_PLUGIN_ROOT}/scripts/format.sh\""`. Exec form (`args` present) spawns directly, no shell, no quoting — "Prefer exec form for any hook that references a path placeholder."
`claude plugin validate` warns on unquoted variables in shell-form commands. (Changelog: a plugin async Stop hook with an unquoted path containing a space once caused an endless loop.)

"A plugin's hooks don't wait for one of the plugin's skills or commands to be used. Claude Code registers them when a session loads the plugin." They also run inside subagents.
A `modules` key in the same `hooks/hooks.json` makes the plugin a "mod" (JavaScript hooks inside Claude Code) — separate feature (D/plugins/mods/overview).

### 2.2 Events [DOC HOOKS#hook-lifecycle]
`SessionStart`, `Setup`, `UserPromptSubmit`, `UserPromptExpansion`, `PreSkillShellCommand`, `PreToolUse`, `PermissionRequest`, `PermissionDenied`, `PostToolUse`,
`PostToolUseFailure`, `PostToolBatch`, `Notification`, `MessageDisplay`, `SubagentStart`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `Stop`, `StopFailure`,
`TeammateIdle`, `InstructionsLoaded`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`, `WorktreeRemove`, `PreCompact`, `PostCompact`,
`PreModelSwitch`, `PostModelSwitch`, `Elicitation`, `ElicitationResult`, `SessionEnd`.

### 2.3 Matchers [DOC HOOKS#matcher-patterns]
- `"*"`, `""`, or omitted = match all.
- Only letters, digits, `_`, `-`, spaces, `,`, `|` = exact string or list (`Edit|Write`, `Edit, Write`).
- Any other character = **unanchored JavaScript regex** (`mcp__memory__.*`; `Edit.*` also matches `NotebookEdit`; anchor with `^...$`).
- What is matched: tool name (tool events); `SessionStart` source (`startup`, `resume`, `clear`, `compact`, `fork`); `SessionEnd` reason; `PreCompact`/`PostCompact` trigger (`manual`, `auto`);
  `SubagentStart`/`SubagentStop` agent type (plugin agents: `^my-plugin:reviewer$`, the colon forces the regex path); `StopFailure` error type; `Notification` type; etc.
- **No matcher support** (silently ignored): `UserPromptSubmit`, `PostToolBatch`, `Stop`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `WorktreeCreate`, `WorktreeRemove`, `MessageDisplay`, `CwdChanged`.
- Per-handler `if` field (permission rule syntax, e.g. `"Bash(git *)"`, `"Edit(*.ts)"`), only on tool events and `PreSkillShellCommand`.
- A plugin's own MCP tools must be matched by full name `mcp__plugin_<plugin>_<server>__<tool>`.

### 2.4 Handler types and fields [DOC HOOKS#hook-handler-fields]
Five types: `command`, `http`, `mcp_tool`, `prompt`, `agent` ("Agent hooks are experimental and may change").
Common fields: `type`, `if`, `timeout` (seconds), `statusMessage`, `once` (skill frontmatter only).
**Timeout defaults**: 600 for `command`/`http`/`mcp_tool`; 30 for `prompt`; 60 for `agent`; lowered to 30 on `UserPromptSubmit`/`PreModelSwitch`/`PostModelSwitch`, 10 on `MessageDisplay`;
`SessionEnd` hooks share a 1.5 s budget ("Timeouts set on plugin-provided hooks don't raise the budget"; env `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS`).
A timed-out hook's output is discarded (no decision).
Command fields: `command`, `args`, `async`, `asyncRewake`, `shell` (`bash`/`powershell`), `onFailure` (`continue`/`block`, v2.1.295+).
Prompt/agent fields: `prompt` (`$ARGUMENTS` = hook input JSON), `model`, `continueOnBlock` (prompt only). Response schema `{"ok": true|false, "reason": "...", "impossible": true|false}`.
Matching hooks run in parallel. `SessionStart` supports only `command` and `mcp_tool`.

### 2.5 Environment for hook processes
- `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, `CLAUDE_PLUGIN_OPTION_<KEY>` (one per `userConfig` option, key uppercased).
- `CLAUDE_ENV_FILE`: "available for SessionStart, Setup, CwdChanged, and FileChanged hooks. Other hook events don't have access".
- `CLAUDE_CODE_REMOTE` = `"true"` in remote web environments, unset in the local CLI. `$CLAUDE_EFFORT`. "There is no `$CLAUDE_MODEL` environment variable."
- Hooks inherit the parent environment; they run without a controlling terminal (no `/dev/tty`).
- [TEST] Stop hook env: `CLAUDE_PLUGIN_DATA`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PROJECT_DIR` present, **no** `CLAUDE_ENV_FILE`. SessionStart hook env additionally had
  `CLAUDE_ENV_FILE=/root/.claude/session-env/<session-id>/sessionstart-hook-0.sh`.

### 2.6 Common stdin fields [DOC HOOKS#common-input-fields]
`session_id`, `prompt_id`, `transcript_path`, `cwd`, `scratchpad_dir`, `permission_mode`, `effort` {`level`}, `hook_event_name`, plus `agent_id`/`agent_type` inside a subagent.
`transcript_path` "is written asynchronously and may lag the in-memory conversation".

### 2.7 Exit codes and JSON output [DOC HOOKS#exit-code-output, #json-output]
- Exit 0 = success; JSON on stdout is applied. Exit 2 = blocking error (stderr is the reason). Any other code = non-blocking error ("Exit code 1 ... is a non-blocking error").
- "Choose one approach per hook: either use exit codes alone for signaling, or exit 0 and print JSON." Print nothing but the JSON object on stdout.
- Universal JSON fields: `continue` (false = stop entirely), `stopReason`, `suppressOutput` ("Has no effect"), `systemMessage`, `terminalSequence`.
- `additionalContext`, `systemMessage`, `initialUserMessage` and plain stdout are capped at **10,000 characters** each (overflow is saved to a file, 2,000-char preview).
- Advice: write injected context "as factual statements rather than imperative system instructions" — command-like text "can trigger Claude's prompt-injection defenses".

---

## 3. Stop / SubagentStop / StopFailure

### 3.1 Stop input [DOC HOOKS#stop-input]
"Runs when the main Claude Code agent has finished responding. Does not run if the stoppage occurred due to a user interrupt. API errors fire StopFailure instead."
Event fields: `stop_hook_active`, `last_assistant_message`, `background_tasks`, `session_crons`.
```json
{
  "session_id": "abc123",
  "transcript_path": "~/.claude/projects/.../00893aaf-19fa-41d2-8238-13269b9b3ca0.jsonl",
  "cwd": "/Users/...",
  "permission_mode": "default",
  "hook_event_name": "Stop",
  "stop_hook_active": true,
  "last_assistant_message": "I've completed the refactoring. Here's a summary...",
  "background_tasks": [
    { "id": "task-001", "type": "shell", "status": "running", "description": "tail logs", "command": "tail -f /var/log/syslog" }
  ],
  "session_crons": [
    { "id": "cron-001", "schedule": "0 9 * * 1-5", "recurring": true, "prompt": "check the build" }
  ]
}
```
[TEST] Real stdin of a Stop hook under `claude -p` (v2.1.334):
```json
{"session_id":"865b…","transcript_path":"/root/.claude/projects/<slug>/865b….jsonl","cwd":"…/work","prompt_id":"1684…","permission_mode":"default","effort":{"level":"medium"},"hook_event_name":"Stop","stop_hook_active":false,"last_assistant_message":"zebra42","background_tasks":[],"session_crons":[]}
```
Use `last_assistant_message` rather than parsing the transcript ("the transcript file isn't guaranteed to include the final message at Stop time").
`background_tasks`/`session_crons` let a hook tell "session is done" from "paused waiting for background work".

### 3.2 Blocking the stop [DOC HOOKS#stop-decision-control]
Three equivalent-ish ways:
1. Exit 0 + JSON `{"decision": "block", "reason": "Must be provided when Claude is blocked from stopping"}` (`reason` required).
2. Exit 2 with the reason on stderr ("routes the same way as `reason`").
3. Exit 0 + `{"hookSpecificOutput": {"hookEventName": "Stop", "additionalContext": "Please run the test suite before finishing"}}` — continues the conversation too, but
   "the transcript labels it `Stop hook feedback` and no hook error notification is shown". Same loop protections.

`{"continue": false}` takes precedence over exit 2 on Stop/SubagentStop (the turn ends).
Gotcha for plugins: on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, "when stdout is blank and stderr contains `No such file` or `can't open` ... Claude Code assumes a missing script,
so exit 2 is a non-blocking error" -> prefer the JSON form.

### 3.3 Loop protection
- `stop_hook_active` "is `true` when Claude Code is already continuing as a result of a stop hook". Standard guard (HOOKS-GUIDE):
  `if [ "$(echo "$INPUT" | jq -r '.stop_hook_active')" = "true" ]; then exit 0; fi`
- Hard cap: "after stop hooks have continued the turn eight times in a row, Claude Code overrides the next block and ends the turn. The count ... resets each time Claude calls a tool."
  Raise with `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`.
- Prompt-type Stop hooks: `ok: false` feeds the reason back; `impossible: true` lets the turn end. `/goal` is "a built-in shortcut for a session-scoped prompt-based Stop hook".

[TEST] Plugin Stop hook returning `{"decision":"block","reason":"…also output the word PINEAPPLE."}` when `stop_hook_active` is false: under `claude -p` the hook ran twice,
first with `stop_hook_active:false` / `last_assistant_message:"ok"`, then `stop_hook_active:true` / `"PINEAPPLE"`; final stdout was `PINEAPPLE`.

### 3.4 Does Stop fire in `claude -p`?
- [TEST] **Yes** on v2.1.334, for a plugin loaded with `--plugin-dir` (both Stop and SessionStart fired, and blocking worked).
- [DOC HEADLESS] Without `--bare`, "`claude -p` discovers and loads them as an interactive session would". With **`--bare`** hooks are skipped, including "the `hooks/hooks.json` or `hooks` manifest key
  of a plugin you load with a flag". "`--bare` ... will become the default for `-p` in a future release." -> do not assume hooks under `-p` long-term.
- On SIGTERM in `-p`, only `SessionEnd` hooks run.

### 3.5 StopFailure [DOC HOOKS#stopfailure]
"Runs instead of Stop when the turn ends due to an API error. Claude Code ignores the hook's output and exit code" (except `terminalSequence`). No decision control.
Input: `error` (matcher), optional `error_details`, optional `last_assistant_message` (here it is the API error string).
`error` values: `rate_limit`, `authentication_failed`, `oauth_org_not_allowed`, `account_on_hold`, `billing_error`, `invalid_request`, `model_not_found`, `server_error` (also HTTP 529),
`max_output_tokens`, `cloud_credential_error`, `unknown`.
```json
{ "session_id": "abc123", "transcript_path": "…", "cwd": "…", "hook_event_name": "StopFailure",
  "error": "rate_limit", "error_details": "429 Too Many Requests", "last_assistant_message": "API Error: Rate limit reached" }
```
Related: `Notification` types `quota_auto_resume_fired` / `quota_auto_resume_stale` / `quota_auto_resume_disabled` fire around claude.ai usage-limit waits (v2.1.234+).

### 3.6 SubagentStop [DOC HOOKS#subagentstop]
Fields: `stop_hook_active`, `agent_id`, `agent_type`, `agent_transcript_path` (nested `subagents/` folder), `last_assistant_message`, `background_tasks`, `session_crons` (parent-scoped).
```json
{ "session_id": "abc123", "transcript_path": "~/.claude/projects/.../abc123.jsonl", "cwd": "/Users/...", "permission_mode": "default",
  "hook_event_name": "SubagentStop", "stop_hook_active": false, "agent_id": "def456", "agent_type": "Explore",
  "agent_transcript_path": "~/.claude/projects/.../abc123/subagents/agent-def456.jsonl",
  "last_assistant_message": "Analysis complete. Found 3 potential issues...", "background_tasks": [], "session_crons": [] }
```
Same decision control as Stop (`decision: "block"` + `reason` keeps the subagent running). Caveats:
- Also fires for Claude Code's internal agents (prompt suggestions, `/btw`) with `agent_type` = session agent name or `""`; a matcher naming agent types does not match the empty string.
- With the `SubagentHandback` tool (v2.1.271+), `last_assistant_message` is the closing text, not the delivered report (that is `tool_input.message` of the `SubagentHandback` call).
- "To inject context into the parent session after a subagent returns, use a `PostToolUse` hook on the `Agent` tool instead."
- A `Stop` hook in subagent frontmatter is converted to `SubagentStop` (but frontmatter hooks are ignored for plugin agents).

---

## 4. SessionStart, PreCompact, PostCompact

### 4.1 SessionStart [DOC HOOKS#sessionstart]
Matchers / `source`: `startup`, `resume` (`--resume`, `--continue`, `/resume`), `clear` (`/clear`), `compact` ("Auto or manual compaction"), `fork`.
Only `command` and `mcp_tool` handlers. Runs in the background at interactive launch; "Claude's first response still waits for the hooks to finish".
Input: common fields + `source`, optional `model`, `agent_type`, `session_title`; on `resume`/`fork`: `seconds_since_last_response`, `context_tokens`, `prompt_cache_likely_expired`, `estimated_cache_write_usd`.
[TEST] `{"session_id":"…","transcript_path":"…","cwd":"…","hook_event_name":"SessionStart","source":"startup"}` (no `model` in this run).

Injecting context — two ways:
- Plain stdout: "Claude Code adds a SessionStart hook's plain-text stdout to Claude's context." [TEST] confirmed: the model answered with a token only printed by the hook.
- JSON:
```json
{ "hookSpecificOutput": { "hookEventName": "SessionStart",
    "additionalContext": "Current branch: feat/auth-refactor\nUncommitted changes: src/auth.ts, src/login.tsx\nActive issue: #4211 Migrate to OAuth2",
    "sessionTitle": "auth-refactor" } }
```
Other SessionStart outputs: `initialUserMessage` (first user turn in `-p`), `sessionTitle`, `watchPaths` (for `FileChanged`), `reloadSkills` (re-scan skill dirs after the hook).
The context is inserted "at the start of the conversation, before the first prompt". No blocking. Exit 2 only shows stderr to the user.
"`SessionStart` hooks run again on resume with `source` set to `\"resume\"`" — the right place to refresh state; `source: "compact"` is the place to re-inject project state after compaction.
`CLAUDE_ENV_FILE`: append `export NAME=value` lines; "Each Bash command runs the file's contents as shell code before the command itself."
```bash
if [ -n "$CLAUDE_ENV_FILE" ]; then echo 'export NODE_ENV=production' >> "$CLAUDE_ENV_FILE"; fi
```
Dependency-install pattern into `${CLAUDE_PLUGIN_DATA}` is documented in COMPONENTS#install-dependencies-into-the-data-directory.

### 4.2 PreCompact [DOC HOOKS#precompact]
Matchers: `manual` (`/compact`), `auto` (auto-compact window and idle compaction). Input adds `trigger` and `custom_instructions` (text passed to `/compact`, else `null`).
```json
{ "session_id": "abc123", "transcript_path": "…", "cwd": "…", "hook_event_name": "PreCompact", "trigger": "manual", "custom_instructions": null }
```
Can do: **block** compaction (exit 2 or `{"decision":"block"}`) — blocking a recovery compaction makes the request fail; **steer the summary**: "When a PreCompact hook exits 0 and doesn't block,
Claude Code uses its stdout as instructions for the compaction summary" (under 10,000 chars, cut beyond). `systemMessage` and `continue` are discarded. Good place to save state to disk.

### 4.3 PostCompact [DOC HOOKS#postcompact]
Same matchers. Input adds `trigger` and `compact_summary`.
```json
{ "session_id": "abc123", "transcript_path": "…", "cwd": "…", "hook_event_name": "PostCompact", "trigger": "manual", "compact_summary": "Summary of the compacted conversation..." }
```
"PostCompact hooks have no decision control." It is listed among the side-effect-only events, so it **cannot inject context**; use `SessionStart` with matcher `compact` for that.

---

## 5. Subagents in plugins

### 5.1 Frontmatter [DOC AGENTS#frontmatter-reference]
Required: `name`, `description`. Field names are camelCase; unknown fields ignored silently. Body = system prompt.
All fields: `name`, `description`, `tools`, `disallowedTools`, `model` (`sonnet`, `opus`, `haiku`, `fable`, full ID, `inherit`), `permissionMode`, `maxTurns`, `autoCompactWindow`,
`skills`, `mcpServers`, `hooks`, `memory` (`user`/`project`/`local`), `background`, `omitClaudeMd`, `effort`, `isolation` (`worktree`), `color`, `initialPrompt`, `experimental` (`cacheTtl`).

### 5.2 Plugin restrictions [DOC COMPONENTS#frontmatter-fields-in-plugin-agents, AGENTS]
- **Supported** in plugin agents: `name`, `description`, `model`, `effort`, `maxTurns`, `autoCompactWindow`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `omitClaudeMd`,
  `isolation` (only `"worktree"`), `color`, `experimental.cacheTtl`.
- **Ignored**: `permissionMode`, `hooks`, `mcpServers`, `initialPrompt`. "For security reasons, plugin subagents don't support the `hooks`, `mcpServers`, or `permissionMode` frontmatter fields."
  Author guidance: ship hooks in `hooks/hooks.json` and MCP servers in `.mcp.json` instead (they then apply plugin-wide, not only inside the agent).
- Plugin agents have the lowest priority (5) among scopes. Unparseable frontmatter still loads the agent under its filename with description `Agent from <plugin> plugin`.
- Example:
```markdown
---
name: security-reviewer
description: Reviews code changes for security issues. Use after edits to authentication or input handling.
model: sonnet
---
You are a security reviewer. ...
```

### 5.3 Nesting, skills
- **Subagents can spawn subagents** [DOC AGENTS#let-subagents-spawn-their-own-subagents]: "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation."
  Env `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (`1` turns nesting off). To stop one agent from spawning, omit `Agent` from `tools` or add it to `disallowedTools`.
  The `Agent(type1, type2)` allowlist only applies to an agent running as the main thread (`claude --agent`); in a subagent the type list is ignored.
  Concurrency: at least 20 subagents at once (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`).
- `skills:` preloads full skill content (first 32 names); skills with `disable-model-invocation: true` cannot be preloaded. Subagents can still invoke other skills through the Skill tool.
- A skill can run in a subagent with `context: fork` + `agent:` (section 1.5). "The Task tool was renamed to Agent" in 2.1.63 (`Task(...)` still an alias).
- Custom subagents spawned from the main conversation "already start in the background" by default.

---

## 6. MCP servers in a plugin

[DOC MCP#plugin-provided-mcp-servers, COMPONENTS#mcp-servers]
- Declare in `.mcp.json` at the plugin root (same shape as a project `.mcp.json`; the `mcpServers` wrapper is optional) or inline under `mcpServers` in `plugin.json`
  (also a path, an array, or a `.mcpb`/`.dxt` bundle path or https URL). Manifest entries replace same-named `.mcp.json` entries.
```json
{ "mcpServers": { "db": { "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/server.js"] } } }
```
- **Auto-start**: "When you enable a plugin, Claude Code starts its MCP servers automatically"; at session startup servers of enabled plugins connect automatically.
  Users cannot add/remove them with `/mcp` but can toggle one off. In non-interactive sessions `/reload-plugins` does not connect/disconnect plugin MCP servers.
- **Tool names**: `mcp__plugin_<plugin-name>_<server-name>__<tool-name>`, characters outside `A-Za-z0-9_-` replaced with `_`, e.g. `mcp__plugin_my-plugin_database-tools__query`.
  Use this in permission rules, `allowed-tools`, agent `tools`, hook matchers. `mcp__database-tools__.*` "never fires for a plugin-bundled server".
- Server display name: `plugin:<plugin>:<server>`.
- Substitution: `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_PROJECT_DIR}`, `${user_config.KEY}`, and user env `${VAR}` in `command`/`args`/`env` (stdio) or `url`/`headers`/`headersHelper`.
- **Approval**: for marketplace-installed plugins the docs describe no per-server approval — only the generic trust warning shown in the `/plugin` details pane
  ("Plugins can run code on your computer ... Make sure you trust a plugin before installing"). "Most plugins install without a prompt" (PCLI). "Installing a plugin also enables it" unless `defaultEnabled: false`.
  Calls to the plugin's MCP tools are ordinary tool calls, so the user's permission rules/prompts apply; the server process itself runs outside the sandbox with user privileges.
  Exception: a plugin shared through a repository (`<project>/.claude/skills/<name>/` with a manifest) — "MCP servers it declares go through the same per-server approval as a project `.mcp.json`" (LOADING).
- `userConfig` values are prompted at install/enable in `/plugin` (not by the `claude plugin install` shell command; use `--config KEY=VALUE` or `claude plugin configure --values-stdin`).
- **Tool search / deferral** [DOC MCP#scale-with-mcp-tool-search]: "Tool search is enabled by default: MCP tools are deferred and discovered on demand." "Only tool names and server instructions load at session start."
  Limits: server instructions and upfront tool descriptions cut at 4,096 chars; descriptions loaded through tool search at 16,384.
  `ENABLE_TOOL_SEARCH`: unset/`true` = deferred; `auto` / `auto:N` = threshold (10% of context by default); `false` = all upfront.
  Per server: `"alwaysLoad": true|false` in the server config; per tool: `_meta: {"anthropic/alwaysLoad": true}`. `alwaysLoad: true` makes startup wait for the server (5 s cap).
  -> context cost of a plugin MCP server is mostly tool names + server instructions; write good server instructions so Claude knows when to search.
- `claude plugin details <name>` shows "component inventory and projected token cost" [CLI].

---

## 7. Marketplace, install, versions, validate, eval

### 7.1 marketplace.json [DOC MKT-REF]
Path: `.claude-plugin/marketplace.json`; the directory containing `.claude-plugin/` is the marketplace root and relative sources resolve from it.
Required top-level: `name`, `owner` ({`name` required, `email`, `url`}), `plugins`. Optional: `$schema`, `description` (validate warns if missing), `version`,
`metadata.description`, `metadata.version`, `metadata.pluginRoot`, `forceRemoveDeletedPlugins`, `allowCrossMarketplaceDependenciesOn`, `renames`.
Plugin entry: required `name`, `source`; optional `description`, `version`, `category`, `tags`, `strict` (default `true`), `relevance`, `dependencies`, `engines`, `defaultEnabled`,
`displayName`, `metadata`, `headers`, `headersHelper`, plus any `plugin.json` field except the directory-listing ones.
Sources: relative path string (`"./plugins/x"`, must start with `./`; `"."`/`"./"` = the root itself), or object `{"source": "github", "repo": "owner/repo", "ref", "sha"}`,
`url` (`url`, `ref`, `sha`), `git-subdir` (`url`, `path`, `ref`, `sha`), `npm` (`package`, `version`, `registry`), `archive` (`url`, `sha256`), `command`.
`strict: true` + `plugin.json` present: `plugin.json` is the authority, entry component fields are appended (entry `hooks` replace per event). `strict: false` + entry components + `plugin.json` = conflict, plugin fails to load.
Entry `mcpServers`/`lspServers`/`userConfig`/`channels` do not apply when `plugin.json` exists.

```json
{
  "name": "my-marketplace",
  "description": "Plugins for my team",
  "owner": { "name": "Your Name" },
  "plugins": [
    { "name": "my-first-plugin", "source": "./plugins/my-first-plugin", "description": "A greeting plugin to learn the basics" }
  ]
}
```

### 7.2 One repo as both marketplace and plugin [DOC PUBLISH#add-the-marketplace-file-to-your-repository]
"save the marketplace file beside `plugin.json` in `.claude-plugin/`, with one entry whose `source` is `\"./\"`, the repository root. Give the entry the same `name` as `plugin.json`":
```json
{ "name": "your-marketplace", "owner": { "name": "Your Name" }, "plugins": [ { "name": "deploy-helper", "source": "./" } ] }
```
`claude plugin validate .` then validates the marketplace and the plugin manifest + component files (v2.1.289+).
Note: `--plugin-dir` at a marketplace root that also has a `plugin.json` loads it as a plugin; a marketplace root without `plugin.json` is treated as a folder of plugins (CREATE).

### 7.3 Install commands and updates
- Shell: `claude plugin marketplace add owner/repo` (also `owner/repo@ref`, git URL, URL to a `marketplace.json`, local path) then `claude plugin install name@marketplace [-s user|project|local]`.
  One step: `claude plugin install name --marketplace owner/repo` (v2.1.292+).
- In session: `/plugin marketplace add owner/repo`; `/plugin install name@marketplace` (opens the details pane where the user confirms); `/plugin install name --marketplace owner/repo` (v2.1.275+).
  `/plugin` is interactive-terminal only (not in `claude -p`).
- Scopes: user (`~/.claude/settings.json` `enabledPlugins`), project (`.claude/settings.json`, each collaborator still installs), local (`.claude/settings.local.json`).
- **Version resolution** [DOC LOADING#versions-and-updates]: 1) `version` in `plugin.json`, 2) `version` in the marketplace entry, 3) otherwise the git commit SHA (12 chars) for git-based sources.
  "a manifest that pins `\"version\": \"1.0.0\"` keeps every user on the cached copy until its author changes the string, however many commits they push. To let users track commits instead,
  leave `version` out of both the manifest and the entry."
- Updates: `claude plugin update name@marketplace` ("restart required to apply" [CLI], or `/reload-plugins`). Auto-update is **off by default** for third-party marketplaces; when on, it runs
  after the first message plus a random delay of up to ten minutes.
- `claude plugin tag` creates a `{name}--v{version}` git tag (needed when other plugins depend on version ranges).
- Local-path marketplaces load plugins in place (current files at each session start).

### 7.4 `claude plugin validate` [DOC PCLI#plugin-validate, CLI]
`claude plugin validate <path> [--strict] [--json] [--profile directory]`. Path = manifest file or directory (picks `.claude-plugin/marketplace.json`, else `.claude-plugin/plugin.json`,
else component dirs). Also available as `/plugin validate <path>`.
Checks: JSON syntax, field types, required fields, unknown fields (warnings), kebab-case name, reserved names, missing `version`/`description`/`author` (warnings), component path prefix/containment/existence,
frontmatter of every skill, agent and command file, hooks files (incl. unquoted path variables), MCP entries (dropped entries, undeclared `${user_config.KEY}`, bad URLs; warnings for non-loopback `http://` and literal credentials),
`CLAUDE.md` at plugin root (warning). Not checked: an invalid `.lsp.json`, a `SKILL.md` at the plugin root, plugin files in other directories during a marketplace run. Symlinks are not followed.
Exit codes: `0` passed (maybe with warnings), `1` failed (or warnings under `--strict`), `2` validator error.
[TEST] On a minimal plugin the output also listed "Provides:" (hooks, skills), "Hosts not declared" (suggesting `network.hosts`), and "plugin directory checks" (README missing, LICENSE missing, no icon) that
"do not change the result" unless `--profile directory` is passed.

### 7.5 `claude plugin eval` [DOC EVALS, CLI]
Purpose: run the plugin against a suite of cases and score them; compare with a **no-plugin baseline**. Requires v2.1.269+, git 2.31+ if git is installed, a plugin dir with a manifest.
Availability caveat: error strings "plugin eval is currently in early access" (old build) and "plugin eval is currently unavailable" (switched off server-side) exist.

Where files go — `evals/` inside the plugin (override with `"experimental": {"evals": "quality/evals"}` or `--eval-dir`):
```text
evals/
├── <case>/
│   ├── prompt.md          # frontmatter: case and run fields; body: the prompt
│   ├── case.yaml          # optional: context.* fields, or the whole case in one file
│   ├── graders/<name>.md  # one grader per file; frontmatter: type and options; body: rubric
│   └── mocks/             # optional per-case mocks
├── mocks/<server>/<tool>.md, _server.md, _tools.json, fixtures/
└── results/<timestamp>/   # aggregate-result.json, report.html (add results/ to .gitignore)
```
A directory is a case when it holds `prompt.md` or `case.yaml`; a case needs at least one grader.

`prompt.md` frontmatter (unknown key = error): `schema_version` ("1.1"), `name`, `description`, `tags`, `plugins`, `runs` (default 3, 1–50), `expected_outcome`, `model`,
`max_turns` (default 10, max 200), `timeout_seconds` (default 300, max 3600), `allowed_tools`, `disallowed_tools`, `append_system_prompt`, `env` (keys must match `EVAL_[A-Z0-9_]*`).
```markdown
---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
---
Write me a commit message for this change: I renamed getUser to fetchUser and updated the three call sites.
```
`case.yaml`-only fields: `context.scaffold_script` (bash, runs only with `--scaffold`, 120 s), `context.history_file` (`.jsonl` transcript to resume), `context.add_dirs`, `execution.prompt`, `graders`.

Grader frontmatter: `type` (required), `weight` (default 1), `arm` (`with-only` | `both`). Types — "There are no custom-code graders":

| Type | Options | Passes when |
| :- | :- | :- |
| `regex` | `pattern`, `flags`, `match` (`not_contains`, `"count:N"`), `target` | JS regex found in target |
| `tool_used` | `tool`, `input_match`, `min` (1), `max` | call count within bounds |
| `tool_order` | `before`, `after` | first `before` call precedes first `after` call |
| `file_exists` | `path` (glob), `exists` | a file **created** during the run matches |
| `llm` | `criteria` (file body), `focus` | judge votes PASS in at least 2 of 3 votes |
| `baseline` | `baseline_file`, `criteria` | judge finds run at least as good as the reference transcript |

`target`/`focus` values: `last_message` (default), `trace`, `files`, `{ source: file, path: <path> }`, `mock_calls`.
Skill-trigger grader from the docs:
```markdown
---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?your-skill-name"'
---
```
What it measures: outcome quality (graders on final message / produced files / trace), **triggering** (`tool_used: Skill`, `tool_order`), and plugin contribution `Δ = WITH − W/OUT`.
Under the default `--ablation with-without`, `tool_used: Skill` graders, `mock_calls` graders and `arm: with-only` graders are reported as indicators only (`scored: false`), not part of the score.
Scoring: run score = weighted fraction of graders passed; case score = mean over runs; case passes at `--threshold` (default `1.0`).

Running: `claude plugin eval .` from the plugin root (target = path, plugin name, or `plugin@marketplace`); `claude plugin eval init` (interactive interview, needs a terminal) or
`claude plugin eval init --bare <name>` (blank template). Flags [CLI]: `--ablation none|with-without`, `--allow-real-servers`, `--allow-tools`, `--case <glob>`, `-j/--concurrency` (1–8),
`--disallow-tools`, `--eval-dir`, `--json [path]`, `--judge-model` (default haiku per CLI help), `--keep-temp`, `--max-cost-usd`, `--mocks record|off`, `--model`, `--no-publish`, `--no-scaffold`,
`--output-dir`, `--publish-report`, `--report`, `--runs`, `--scaffold`, `--tag`, `--threshold`, `--trust-plugin`, `--verbose`.
CI example: `claude plugin eval . --trust-plugin --json results.json --threshold 0.8 --model claude-sonnet-5 --judge-model claude-haiku-4-5 --no-publish --max-cost-usd 20`.
Exit codes: 0 pass, 1 below threshold/load error/API error/untrusted, 2 partial (cost ceiling or credential rejected), 130 interrupted, 143 terminated.
**By default the HTML report is published to claude.ai** when the account supports it — pass `--no-publish` to keep it local [CLI].

Isolation / sandbox: each run is a `claude -p` child with a temporary home, working directory and config, "with only your plugin loaded"; no user settings, CLAUDE.md, other plugins, MCP servers or memory;
the workspace starts **empty**; the eval directory is hidden from the agent. Runs never ask for permission: tools not granted are removed. Read-only tools come from the case's `allowed_tools`
(`Read`, `Glob`, `Grep`, `Skill`, `Agent`, `TodoWrite`, task tools); `Bash`, `Write`, `Edit`, `WebFetch`, `WebSearch`, `mcp__*` need `--allow-tools`.
Granting Bash requires an OS sandbox backend (Linux: `bubblewrap` and `socat`), otherwise each run is refused. Plugin MCP servers are **not started** unless mocked
(`evals/mocks/<server>/<tool>.md`) or `--allow-real-servers` / `--mocks off`. **The plugin's hooks do run**, outside the sandbox ("isn't a boundary against the plugin's own code").
First run on an untrusted directory asks `Trust this plugin directory?` (`--trust-plugin` for CI).

Cost: "Every eval run and every judge grader is a real model call on your account". Roughly cases × runs agent runs, doubled by the baseline arm, "plus three short judge calls per `llm` or `baseline` grader per run".
Reduce with `--ablation none`, `--runs 1`, non-judge graders, `--max-cost-usd`.
Separate tool: the skill-creator plugin uses its own `evals/evals.json` format; "neither tool reads the other's case files".

---

## 8. Local testing [DOC CREATE#develop-without-a-marketplace, PCLI]
- `claude --plugin-dir ./my-plugin` (repeatable; directory or `.zip`; a folder of plugins since v2.1.265). Session-only plugin, id `<name>@inline`. Without a manifest the plugin is named after its directory.
  A session-only plugin overrides an installed plugin of the same name for that session.
- `claude --plugin-url https://…/plugin.zip`; env `CLAUDE_CODE_PLUGIN_DIRS` (absolute paths, v2.1.280+). Managed setting `disableSideloadFlags` can forbid all three.
- `claude --plugin-dir ./my-plugin plugin list` shows the session-only plugin and load errors.
- `/reload-plugins [--force]`: applies plugin edits/installs/enables to the running session; prints
  `Reloaded: N plugins · N skills · N agents · N hooks · N plugin MCP servers · N plugin LSP servers`. If the reload would add/remove a plugin MCP server it is **not applied** without `--force`
  (prompt-cache invalidation). Works in `-p`/SDK only when typed by the user, and does not connect/disconnect MCP servers there.
- `claude plugin init <name>` scaffolds a "skills-directory plugin" at `~/.claude/skills/<name>/` (auto-loads as `<name>@skills-dir`); the same layout at `<project>/.claude/skills/<name>/` shares it via a repository.
- Debug order: `claude plugin validate <path>` -> `/reload-plugins` -> `/plugin` (Installed and Errors tabs) -> `claude plugin list` -> `/mcp`, `/hooks`, `claude --debug`.
- [TEST] `claude -p "…" --plugin-dir ../tp` loaded the plugin's hooks and skill with no trust prompt.

---

## 9. What else a plugin can ship

| Capability | Exists? | Source |
| :- | :- | :- |
| Skills, legacy commands, agents, hooks, MCP servers | Yes | COMPONENTS |
| `bin/` executables on the Bash tool's `PATH` (after the user's own entries, cannot shadow system commands; claude.ai/Cowork refuse plugins with a top-level `bin/`) | Yes | COMPONENTS#executables |
| LSP servers (`.lsp.json`, `lspServers`) | Yes | COMPONENTS#lsp-servers |
| Output styles (`output-styles/<name>.md`, key `outputStyles`; frontmatter `force-for-plugin: true` applies it automatically while the plugin is enabled) | Yes | COMPONENTS, OUTSTYLES |
| Themes (`themes/<slug>.json`, `experimental.themes`) | Yes (experimental key) | COMPONENTS |
| Monitors (`monitors/monitors.json`, `experimental.monitors`; fields `name`, `command`, `description`, `when`: `always` or `on-skill-invoke:<skill>`; **do not start under `-p`**; run outside the sandbox; no `userConfig` access) | Yes (experimental) | COMPONENTS#monitors |
| Workflows (`workflows/*.js`) | Yes | COMPONENTS |
| Channels (`channels`, bound to one of the plugin's MCP servers) | Yes | MANIFEST#channels |
| `userConfig` (types `string`, `number`, `boolean`, `directory`, `file`; `title`, `description`, `required`, `default`, `options`, `multiple`, `sensitive`, `min`/`max`); read via `${user_config.KEY}` or `CLAUDE_PLUGIN_OPTION_<KEY>` | Yes | MANIFEST#user-configuration |
| Dependencies on other plugins (`dependencies`), `engines`, `network.hosts` | Yes | MANIFEST |
| Mods (`modules` key in `hooks/hooks.json`, JS inside Claude Code: panes, commands, tool rules) | Yes | D/plugins/mods/overview |
| Eval suite (`evals/`) | Yes | EVALS |
| `CLAUDE.md` at plugin root | **No** — not loaded, validate warns | MANIFEST |
| `settings.json` at plugin root | **Not documented** in the current layout (see below) | — |
| Status line | **Not documented** as a plugin component | — |

Security summary [DOC SECURITY]: hooks, monitors, MCP/LSP servers run with the user's full privileges **outside the sandbox**; permission rules cover only Claude's tool calls.

---

## 10. CLAUDE.md imports (for completeness) [DOC MEMORY#import-additional-files]
`@path/to/import` in CLAUDE.md; relative to the importing file; max depth "four hops"; skipped inside code spans/blocks; imports do not reduce context cost.
Imports resolving outside the working directory trigger a one-time approval dialog per project. `AGENTS.md` is read by default when present. A plugin cannot contribute a CLAUDE.md.

---

## Introuvable / incertain

1. **Plugin `settings.json`**: the changelog has an old entry "Plugins can ship `settings.json` for default configuration", but the current manifest reference, standard layout and components page
   do not list it. Not confirmed as still supported; do not rely on it.
2. **Status line from a plugin**: no component documented. The changelog mentions a former plugin-provided `subagentStatusLine` and its later removal. Treat as unavailable.
3. **Usage-limit endings**: the docs say StopFailure fires "when the turn ends due to an API error" with `error: rate_limit` among the values, and list `quota_auto_resume_*` notifications for
   claude.ai usage-limit waits. They do not state explicitly which event (StopFailure `rate_limit`, something else, or nothing) fires when a subscription usage limit pauses a turn. Not tested.
4. **Stop under `claude -p`**: confirmed by test on v2.1.334, but not stated in one explicit doc sentence; and `--bare` (announced future default for `-p`) disables all hooks, plugin hooks included.
5. **Per-server MCP approval for marketplace plugins**: docs only describe the generic trust warning and say most plugins install without a prompt; the per-server approval is documented only for
   repository-shared plugins. The exact interactive install UI was not observed (no interactive terminal here).
6. **PostCompact context injection**: docs classify it as no-decision/side-effect only; I did not test whether stdout reaches Claude. Assume it does not.
7. **Which handler types each event accepts**: only SessionStart's restriction (`command`, `mcp_tool`) was read; the full per-event matrix was not extracted.
8. **`claude plugin eval` was not executed** (cost, and its report publishes to claude.ai by default). Format and behaviour above come from docs and `--help` only. Judge default: CLI help says `haiku`,
   the docs say "the model Claude Code uses for background tasks".
9. **`allowed-tools` under `claude plugin eval`**: docs say a skill's own `allowed-tools` cannot widen the run's grants; behaviour of `!` injected commands inside eval runs was not checked.
10. Hook sections not read in full: `http` and `mcp_tool` handler field tables, async hook details, `/hooks` menu, Windows/PowerShell specifics.
