# 04 — Letting Claude SEE the app: browser/mobile automation, dev servers, environment check, default stack

Research date: **2026-12-02**. Everything below was re-read from live sources on that date
(raw GitHub READMEs/docs, npm registry JSON, vendor docs in Markdown). Where a number was
measured locally it is marked **[measured]**; where something could not be confirmed it is in
the last section, "Introuvable / incertain".

Method notes:
- `gh api` was not usable in the research session (repo access not enabled); READMEs were read via
  `raw.githubusercontent.com`, versions via `registry.npmjs.org/<pkg>`.
- Token costs **[measured]** = size of the JSON returned by the MCP `tools/list` call of each
  server, divided by 4 (rough chars-to-tokens heuristic). Real cost in Claude Code differs
  (tool search / deferred loading can reduce it), so treat as relative order of magnitude.

---

## 0. Version table (npm `latest` dist-tag on 2026-12-02)

| Package | Version | Published | License |
|---|---|---|---|
| `@playwright/mcp` | 0.0.86 | 2026-11-18 | Apache-2.0 |
| `@playwright/cli` (binary `playwright-cli`) | 0.1.25 | 2026-11-18 | Apache-2.0 |
| `playwright` / `@playwright/test` | 1.65.2 | 2026-12-01 | Apache-2.0 |
| `chrome-devtools-mcp` | 1.15.0 | 2026-12-02 | Apache-2.0 |
| `@mobilenext/mobile-mcp` | 1.0.21 | 2026-11-30 | Apache-2.0 |
| Maestro CLI (not on npm; `maestro` on npm is an unrelated package) | 2.13.0 (repo `gradle.properties` / CHANGELOG) | — | Apache-2.0 |
| `expo` | 58.1.1 (SDK 58) | 2026-12-02 | MIT |
| `create-expo-app` | 5.0.0 | 2026-09-10 | BSD-3-Clause |
| `expo-router` | 58.0.34 | 2026-12-02 | MIT |
| `expo-sqlite` | 58.0.18 | — | MIT |
| `jest-expo` | 58.0.16 | — | MIT |
| `expo-mcp` (local capabilities package) | 0.2.4 (`next` 0.3.1) | 2026-02-12 | MIT |
| `eas-cli` | 28.0.0 | — | MIT |
| `agent-device` (Callstack) | 0.21.46 | — | MIT |
| `react-native` | 0.88.1 | 2026-10-27 | MIT |
| `react-native-web` | 0.21.4 | — | MIT |
| `nativewind` | 4.2.7 (`rc` 5.0.0-rc.2) | 2026-09-14 | MIT |
| `uniwind` | 1.14.0 | — | MIT |
| `react` | 19.3.1 | 2026-10-14 | MIT |
| `next` | 16.4.6 | 2026-11-09 | MIT |
| `vite` | 8.4.1 | 2026-12-02 | MIT |
| `tailwindcss` | 4.3.5 | 2026-11-06 | MIT |
| `shadcn` (CLI) | 4.23.1 | 2026-11-25 | MIT |
| `typescript` | 7.0.2 | 2026-07-08 | Apache-2.0 |
| `drizzle-orm` | 0.45.4 (`rc` 1.0.0-rc.6) | 2026-10-08 | Apache-2.0 |
| `prisma` | `latest` = **8.0.0-rc.36** (`prev` = 7.10.1) | 2026-11-26 | Apache-2.0 |
| `@supabase/supabase-js` | 2.120.0 | 2026-11-30 | MIT |
| `convex` | 1.51.0 | 2026-11-18 | Apache-2.0 |
| `pocketbase` (JS SDK) | 0.29.0; server v0.40.6 (CHANGELOG) | — | MIT |
| `firebase` (JS SDK) | 13.4.0 | 2026-11-16 | Apache-2.0 |
| Node.js | LTS lines: 22.23.5 (Jod), 24.23.0 (Krypton), 26.14.0 (Lithium) | — | — |

Node minimums: Playwright "latest 22.x, 24.x or 26.x"; Playwright MCP/CLI "Node 20 or newer";
Expo SDK 58 min Node 22.13; Vite 8 "20.19+, 22.12+"; Next 16 min 20.9; agent-device >= 22.12;
mobile-mcp v20+. **Node 22.13+ (better: 24 LTS) satisfies everything.**

---

## 1. Playwright: MCP server, CLI + skill, test agents, Playwright Test

### 1.1 Playwright MCP (`@playwright/mcp` 0.0.86)

Source: https://github.com/microsoft/playwright-mcp (README, raw:
https://raw.githubusercontent.com/microsoft/playwright-mcp/main/README.md)

- Bundles `playwright` 1.66.0-alpha (its own pinned version, see `package.json`).
- Requirements: Node 20+. License Apache-2.0.
- Install in Claude Code: `claude mcp add playwright npx @playwright/mcp@latest`
- Standard config:

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@latest"]
    }
  }
}
```

- Config suited to a headless Linux box / plugin `.mcp.json` (all flags verified in README):

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "-y", "@playwright/mcp@0.0.86",
        "--headless",
        "--isolated",
        "--browser", "chromium",
        "--viewport-size", "1280x720",
        "--output-dir", ".preview/playwright",
        "--console-level", "warning"
      ]
    }
  }
}
```

**Key flags** (each also has an env var `PLAYWRIGHT_MCP_*`):

| Flag | Meaning (from README) |
|---|---|
| `--headless` | Headless; **MCP is headed by default** (opposite of the CLI). |
| `--isolated` | Profile kept in memory, not on disk. Default is a *persistent* profile at `~/.cache/ms-playwright/mcp-{channel}-{workspace-hash}`. A persistent profile can be used by only one browser at a time, so parallel clients (subagents) must use `--isolated` or distinct `--user-data-dir`. |
| `--browser <b>` | README lists: chrome, firefox, webkit, msedge (env doc of the CLI also lists `chromium`). |
| `--caps <list>` | Extra capabilities. The option table says "vision, pdf, devtools"; the tools section additionally documents `config`, `network`, `storage`, `testing`. |
| `--device "iPhone 15"` | Device emulation. |
| `--mobile` | Generic mobile device (Pixel 10 on Chromium, iPhone 17 on WebKit); "Mobile pages are usually lighter, which saves tokens". Not combinable with `--device`. |
| `--viewport-size 1280x720` | Viewport. |
| `--output-dir <path>` | Directory for auto-named output files (screenshots without explicit filename). Explicit filenames resolve against the workspace root. |
| `--snapshot-mode full\|none` | Whether responses embed the accessibility snapshot (default `full`). `none` is the main lever against context bloat. |
| `--image-responses allow\|omit\|only` | Whether screenshots are returned inline as images. |
| `--console-level error\|warning\|info\|debug` | Level of console messages returned. |
| `--storage-state <file>` | Initial cookies/localStorage for isolated sessions (login reuse). |
| `--init-script`, `--init-page` | Inject JS / run a TS setup on the page. |
| `--no-sandbox` | Needed when running as root / in many containers. |
| `--allowed-origins`, `--blocked-origins` | Network filter, explicitly "not a security boundary". |
| `--allow-unrestricted-file-access` | By default file access is limited to workspace roots and **`file://` navigation is blocked** (matters for opening a local HTML mockup, see 1.6). |
| `--codegen typescript\|...\|none` | Language of the Playwright code echoed after each action (default typescript). |
| `--port`, `--host` | Run as standalone HTTP server (`"url": "http://localhost:8931/mcp"`). |
| `--config <json>` | Config file with the same options. |
| `--idle-timeout` | Headless browser closes after 1 h without tool calls by default. |
| `--save-session`, `--secrets`, `--test-id-attribute`, timeouts | See README. |

**Tools** (core, always on — 25 tools): `browser_navigate`, `browser_navigate_back`,
`browser_click`, `browser_type`, `browser_fill_form`, `browser_hover`, `browser_drag`,
`browser_drop`, `browser_select_option`, `browser_press_key`, `browser_file_upload`,
`browser_handle_dialog`, `browser_wait_for`, `browser_resize`, `browser_emulate_media`,
`browser_snapshot` (accessibility tree; can be saved to a file with `filename`, limited with
`depth`), `browser_find`, `browser_take_screenshot` (`filename`, `fullPage`, element target),
`browser_console_messages` (`level`, `all`, `filename`), `browser_network_requests`,
`browser_network_request`, `browser_evaluate`, `browser_run_code_unsafe`, `browser_close`,
`browser_tabs`.
Opt-in: `--caps=vision` (coordinate mouse tools `browser_mouse_*_xy`), `--caps=pdf`
(`browser_pdf_save`), `--caps=testing` (`browser_generate_locator`, `browser_verify_*`),
`--caps=devtools` (tracing, video, recording, highlight, annotate), `--caps=storage`,
`--caps=network` (route mocking, offline), `--caps=config`.

**Snapshot vs vision mode**: default is "snapshot mode" — actions target `ref`s from the
accessibility snapshot, no vision model needed. `browser_take_screenshot` exists in both modes
(for looking, not for acting). `--caps=vision` only adds coordinate-based mouse tools.

**Context cost [measured]**: `tools/list` = 25 tools, 22,260 chars (~5.6k tokens). With
`--caps=vision,testing,devtools`: 49 tools, 37,599 chars (~9.4k tokens). On top of that, every
action response embeds a full page snapshot unless `--snapshot-mode none` (can be thousands of
tokens per step on a real page).

**Linux**: Playwright officially supports Debian 12/13 and Ubuntu 22.04/24.04/26.04 (x86-64,
arm64) — https://playwright.dev/docs/intro#system-requirements. Fedora/Arch are not officially
supported (browsers usually run, but `install-deps` only knows apt). Docker image:
`mcr.microsoft.com/playwright/mcp` (headless chromium only).

**Telemetry**: no telemetry/usage-statistics section in the README (see uncertain section).

**Pitfalls**
- Headed by default: on a machine without `$DISPLAY`, forgetting `--headless` fails.
- `@latest` in `npx` means the pinned Playwright (and therefore the required browser build)
  changes under you; a browser installed by `npx playwright install chromium` from the *project's*
  Playwright version may not match the MCP's alpha version. Pin the MCP version or use
  `--browser chrome` with a system Chrome, or `--executable-path`.
- "Browser installation" tool section in the README is now empty (the older `browser_install`
  tool is not listed any more) — the agent cannot self-install the browser through MCP.
- Chrome refuses to run as root without `--no-sandbox`.
- README: "Playwright MCP is **not** a security boundary."

### 1.2 What the README says about CLI vs MCP (verbatim)

Both READMEs open with the same section. From the playwright-mcp README:

> "This package provides MCP interface into Playwright. If you are using a **coding agent**, you
> might benefit from using the CLI+SKILLS instead."
>
> "**CLI**: Modern coding agents increasingly favor CLI–based workflows exposed as SKILLs over MCP
> because CLI invocations are more token-efficient: they avoid loading large tool schemas and
> verbose accessibility trees into the model context, allowing agents to act through concise,
> purpose-built commands. This makes CLI + SKILLs better suited for high-throughput coding agents
> that must balance browser automation with large codebases, tests, and reasoning within limited
> context windows."
>
> "**MCP**: MCP remains relevant for specialized agentic loops that benefit from persistent state,
> rich introspection, and iterative reasoning over page structure, such as exploratory automation,
> self-healing tests, or long-running autonomous workflows where maintaining continuous browser
> context outweighs token cost concerns."

The playwright-cli README is blunter: "If you are using **coding agents**, that is the best fit."

### 1.3 Playwright CLI (`@playwright/cli` 0.1.25, binary `playwright-cli`)

Source: https://github.com/microsoft/playwright-cli (raw README:
https://raw.githubusercontent.com/microsoft/playwright-cli/main/README.md). The old npm package
`playwright-cli` is deprecated ("use @playwright/cli instead").

- Install: `npm install -g @playwright/cli@latest` then `playwright-cli --help`.
  Without a global install: `npx playwright cli ...` works if the project has Playwright >= 1.59
  (check with `npx --no-install playwright --version`). `npx -y @playwright/cli@latest --version`
  also works **[measured: prints 0.1.25]**.
- Skills: `playwright-cli install --skills` (default target `claude` → `.claude/skills`),
  `--skills=agents` (→ `.agents/skills`), `--global` (home directory).
  "Skills-less operation" is also documented: the agent can learn from `playwright-cli --help`.
- The shipped skill front-matter (https://raw.githubusercontent.com/microsoft/playwright-cli/main/skills/playwright-cli/SKILL.md):
  `allowed-tools: Bash(playwright-cli:*) Bash(npx playwright:*) Bash(npx --no-install playwright:*)`.
  SKILL.md is ~16 KB (~4k tokens) but is only loaded when the skill is invoked; it has
  `references/` files (playwright-tests, request-mocking, running-code, session-management,
  storage-state, **test-generation (plan / generate / heal)**, tracing, video-recording,
  pr-attachments, element-attributes).
- **Headless by default**; `open --headed` to show the browser.
- Architecture: a background daemon per session keeps the browser alive between commands.
  Sessions: `-s=name` / `--session name` / env `PLAYWRIGHT_CLI_SESSION`; `list`, `close-all`,
  `kill-all`. Profile in memory by default (`--persistent` to keep). Headless session shuts down
  after 1 h idle (`open --idle-timeout=<ms>`).
- **Snapshots go to files, not to the context**: after `goto`/`click`/..., the output is a short
  status plus a link like `.playwright-cli/page-<timestamp>.yml`. `snapshot` prints inline on
  demand; `snapshot --filename=f`, `--depth=N`, `snapshot e34` (subtree), `--boxes`;
  `find "text"` / `find --regex` greps the snapshot and returns matches with 3 lines of context.
- Main commands: `open [url]`, `goto`, `click <ref>`, `fill <ref> <text>`, `type`, `press`,
  `hover`, `select`, `check`, `upload`, `drag`, `resize <w> <h>`, `eval`, `run-code`,
  `screenshot [ref] --filename=f --full-page --type=webp --hires`, `pdf`, `console [min-level]`
  (`--all`, `--clear`), `requests` / `request <n>` / `response-body <n>`, `route` (mocking),
  `network-state-set offline`, `state-save/state-load`, cookies/localStorage commands,
  `tracing-start/stop`, `video-start/stop` (+ chapters), `recording-start/stop` (records *user*
  actions and prints Playwright code), `generate-locator <ref>`, `show` (visual dashboard of all
  sessions with live screencast and remote control; `show --annotate` for design feedback),
  `install-browser [browser]` (`--with-deps`, `--only-shell`, ...).
- Mobile: `open --mobile` (Pixel 10 / iPhone 17) or `open --device="iPhone 15"`.
- Element targeting: snapshot refs (`e15`), CSS selectors, or Playwright locators
  (`"getByRole('button', { name: 'Submit' })"`).
- Every action echoes the equivalent Playwright TypeScript ("Ran Playwright code: ...") — this is
  the raw material for recorded tests.
- Output shaping: `--raw` (result only, pipeable to `jq`), `--json`.
- Config: `.playwright/cli.config.json` (workspace) and `~/.playwright/cli.config.json`; same
  `PLAYWRIGHT_MCP_*` env vars as the MCP server. Output dir default `.playwright-cli/`
  (add to `.gitignore`).
- `file://` navigation blocked by default (`allowUnrestrictedFileAccess` to allow).

### 1.4 Comparison for this plugin (Claude Code, Linux, non-developer users)

| Criterion | Playwright MCP | playwright-cli + skill |
|---|---|---|
| Fixed context cost | ~5.6k tokens of tool schemas always loaded (25 tools) **[measured]**; ~9.4k with extra caps | ~0 at rest (skill description only); ~4k tokens when the skill body is loaded |
| Per-step cost | Snapshot embedded in each response by default (`--snapshot-mode none` to stop) | Snapshot written to `.playwright-cli/*.yml`; agent reads/greps only what it needs |
| Permissions in Claude Code | One rule per MCP tool (`mcp__playwright__browser_click`, ...) or server-wide `mcp__playwright`; no shell needed | Bash allow rules: `Bash(playwright-cli:*)`, `Bash(npx playwright:*)`; the skill declares them in `allowed-tools`. A plugin can ship these in its skill front-matter |
| Subagents | Works if the subagent is given the MCP tools; persistent profile is single-instance → need `--isolated`; one shared browser per server process, so parallel subagents collide on the same page | Any subagent with Bash can use it; named sessions (`-s=agentA`) give isolated browsers per subagent — cleaner for parallel work |
| Headless Linux | Must pass `--headless` | Headless by default |
| Mobile viewport | `--mobile` / `--device` at server start (static for the whole session); `browser_resize` at runtime | `open --mobile` / `--device` per session; `resize` at runtime; can keep a desktop and a mobile session side by side |
| Screenshots | `browser_take_screenshot` → file in `--output-dir` and/or inline image | `screenshot --filename` → file; agent then uses Read on the PNG to look at it |
| Console | `browser_console_messages` | `console [level]` |
| Recorded tests | Code echoed per action; `--caps=testing` adds verify/locator tools; test agents use MCP | Code echoed per action; `references/test-generation.md` covers plan → generate → heal; `npx playwright test --debug=cli` + `playwright-cli attach` |
| Human watching | Headed window | `playwright-cli show` dashboard (works even when sessions are headless; needs a display or `show --port` HTTP dashboard) |
| Install burden | Nothing global (`npx`), but pinned alpha Playwright | Global npm install (or project-local Playwright >= 1.59 via `npx playwright cli`) |
| Sandbox interplay | MCP server runs outside the Bash sandbox | Runs inside Bash: if Claude Code's Bash sandbox is on, launching Chromium / the daemon may be blocked |

### 1.5 Playwright Test Agents (planner / generator / healer)

Source: https://playwright.dev/docs/test-agents (raw:
https://raw.githubusercontent.com/microsoft/playwright/main/docs/src/test-agents-js.md).
Introduced in Playwright 1.56.

- `npx playwright init-agents --loop=claude` (also `vscode`, `codex`, `opencode`). Generates agent
  definitions ("collections of instructions and MCP tools") — for Claude Code, subagent
  definitions. "These definitions should be regenerated whenever Playwright is updated."
- **planner**: explores the app, writes a Markdown plan to `specs/*.md`; needs a *seed test*
  (`tests/seed.spec.ts`) that sets up fixtures/global setup.
- **generator**: turns a spec into `tests/*.spec.ts`, verifying selectors live.
- **healer**: runs failing tests, inspects the UI, patches locators/waits, re-runs; marks the test
  skipped if it believes the functionality is broken.
- Conventions: `specs/` (human-readable plans), `tests/` (generated tests), `seed.spec.ts`.
- The `specs/*.md` plan in plain language is a good artefact to show a non-developer for
  approval before tests are generated.

### 1.6 Playwright Test for recorded e2e tests

- Browser install: `npx playwright install chromium` (no sudo; downloads to
  `~/.cache/ms-playwright`, overridable with `PLAYWRIGHT_BROWSERS_PATH`).
  `npx playwright install --with-deps chromium` also installs OS packages → **needs sudo/apt**.
  `npx playwright install-deps chromium` = OS packages only. `--only-shell` installs only the
  headless shell (smaller; enough for headless tests). **[measured]** `npx playwright install
  --dry-run chromium` lists "Chrome for Testing 159.0.8154.6 (playwright chromium v1255)",
  FFmpeg and "Chrome Headless Shell"; `npx playwright install-deps --dry-run chromium` prints the
  missing-package apt command or "All system dependencies are installed." — useful, sudo-free
  probe for the environment check.
  Docs: https://playwright.dev/docs/browsers
- `webServer` in `playwright.config.ts` starts the dev server before tests and waits for it
  (https://playwright.dev/docs/test-webserver):

```ts
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  use: { baseURL: 'http://localhost:3000', trace: 'on-first-retry' },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,   // reuse the server the plugin already started
    timeout: 120_000,
    stdout: 'ignore', stderr: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 500 },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile',  use: { ...devices['Pixel 7'] } },
  ],
});
```

  `url` is considered ready on 2xx/3xx/400/401/402/403. `wait: { stdout: /regex/ }` can capture a
  named group (e.g. the port) into an env var. `port` is deprecated in favour of `url`.
- Visual comparisons (https://playwright.dev/docs/test-snapshots):
  `await expect(page).toHaveScreenshot('landing.png')`. First run writes the golden file to
  `<test>.spec.ts-snapshots/<name>-<project>-<platform>.png` and fails; later runs compare.
  Update with `npx playwright test --update-snapshots`. Docs warn that rendering differs by OS,
  hardware, headless mode → baselines must be generated in the same environment that runs them.
  Options include `maxDiffPixels`, `maxDiffPixelRatio`, `stylePath`.
- Codegen (`npx playwright codegen <url>`, https://playwright.dev/docs/codegen-intro) opens a
  headed browser + inspector: a *human* recorder, needs a display. For an agent, the CLI/MCP
  "code echoed per action" path replaces it; `playwright-cli recording-start` records what a
  human does in a headed session.
- **Mockup comparison**: nothing in Playwright compares "app vs HTML mockup" semantically.
  Workable recipe: serve the mockup over HTTP (e.g. `python3 -m http.server` in the mockup dir —
  `file://` is blocked by default in both MCP and CLI), screenshot mockup and app at the same
  viewport, and let Claude look at both images; optionally pixel-diff with
  `expect(...).toHaveScreenshot()` using the mockup screenshot as baseline (expect noise; tune
  `maxDiffPixelRatio`).

---

## 2. Chrome DevTools MCP (`chrome-devtools-mcp` 1.15.0)

Source: https://github.com/ChromeDevTools/chrome-devtools-mcp — README now titled "Chrome DevTools
for agents"; docs: `docs/configuration.md`, `docs/tool-reference.md`,
`docs/slim-tool-reference.md`, `docs/client-configurations.md`, `docs/troubleshooting.md`,
`docs/cli.md`.

- Built on Puppeteer. Officially supports **Google Chrome and Chrome for Testing only**.
  Requirements: Node LTS, Chrome current stable or newer, npm. License Apache-2.0.
- Also ships a CLI (`chrome-devtools`, `npm i chrome-devtools-mcp@latest -g`) and skills
  (`chrome-devtools`, `chrome-devtools-cli`, `a11y-debugging`, `cookie-debugging`,
  `debug-optimize-lcp`, `memory-leak-debugging`, `troubleshooting`).
- Claude Code: `claude mcp add chrome-devtools --scope user npx chrome-devtools-mcp@latest`
  or as a plugin: `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp` then
  `/plugin install chrome-devtools-mcp@chrome-devtools-plugins`.
- Config for a headless, privacy-conscious setup:

```json
{
  "mcpServers": {
    "chrome-devtools": {
      "command": "npx",
      "args": [
        "-y", "chrome-devtools-mcp@latest",
        "--headless", "--isolated",
        "--no-usage-statistics",
        "--no-performance-crux",
        "--viewport", "1280x720"
      ],
      "env": { "CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS": "1" }
    }
  }
}
```

**Telemetry (confirmed)**: "Google collects usage statistics (such as tool invocation success
rates, latency, and environment information)… **enabled by default**". Opt out with the flag
**`--no-usage-statistics`** (option is `--usageStatistics` / `--usage-statistics`, default true),
or env **`CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS`**; also disabled when `CI` is set.
Separately: performance tools "may send trace URLs to the Google CrUX API" → `--no-performance-crux`.
Update check against npm → env `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS`.

**Key flags**: `--headless` (default false), `--isolated` (temp user-data-dir; default profile is
`~/.cache/chrome-devtools-mcp/chrome-profile`), `--slim`, `--viewport 1280x720`, `--channel`,
`--executablePath`, `--browserUrl` / `--wsEndpoint` / `--autoConnect` (attach to a running
Chrome), `--chromeArg`, `--screenshotFormat jpeg|png|webp`, `--screenshotMaxWidth/Height`
(explicitly "reduces context size"), `--category<X>=false` to drop tool categories
(`Input`, `Navigation`, `Emulation`, `Performance`, `Network`, `Debugging`, `Memory`; opt-in
categories: `NetworkMocks`, `Extensions`, `Pwa`, `Webauthn`, WebMCP), `--experimentalVision`
(coordinate clicks), `--no-javascript-evaluation`, `--no-file-navigations`,
`--allowedUrlPattern` / `--blockedUrlPattern`, `--filesystemRoot`, `--idleTimeout`,
`--redactNetworkHeaders`, `--config` + `--watchConfig`, `--logFile`.

**Tools** (default set = 33 tools **[measured]**):
- Input: `click`, `drag`, `fill`, `fill_form`, `handle_dialog`, `hover`, `press_key`,
  `type_text`, `upload_file` (+ `click_at` with experimental vision).
- Navigation: `list_pages`, `new_page`, `navigate_page`, `select_page`, `close_page`, `wait_for`.
- Emulation: `emulate` (color scheme, CPU throttling, network conditions Slow 3G…, geolocation,
  reduced motion, contrast, extra headers…), `resize_page`.
- Performance: `performance_start_trace`, `performance_stop_trace`, `performance_analyze_insight`.
- Network: `list_network_requests`, `get_network_request`.
- Debugging: `list_console_messages` (filter by type, `includeStackTraces`, preserved across the
  last 3 navigations), `get_console_message`, `evaluate_script`, `get_css_styles` (computed +
  matched rules with source lines), **`lighthouse_audit`** ("Lighthouse scores, failing audits,
  and the DOM nodes they flag for accessibility, SEO, best practices, and agentic browsing…
  This excludes performance"; `device: desktop|mobile`), `take_screenshot` (`filePath`, `fullPage`,
  element `uid`), `take_snapshot`, `screencast_start/stop`, `set_logpoints`.
- Memory: heap snapshot tools (take/compare/analyze).
- `--slim`: only 3 tools — `navigate`, `evaluate`, `screenshot`.

**What it adds over Playwright**: source-mapped console stack traces (README: "check browser
console messages (with source-mapped stack traces)"; `--sourceMaps` default true), performance
traces with insights (LCP etc., optional CrUX field data), Lighthouse a11y/SEO/best-practices
audit, CSS cascade inspection (`get_css_styles`), CPU/network throttling, heap-snapshot memory
debugging, attaching to the user's already-running Chrome (`--autoConnect`, Chrome 144+).
**What it lacks vs Playwright**: Chrome only (no WebKit/Firefox), no test-file generation, no
named device presets (viewport/`emulate` only), no test runner.

**Context cost [measured]**: default 33 tools = 34,688 chars (~8.7k tokens); `--slim` = 3 tools,
1,277 chars (~0.3k tokens). Category flags reduce it in between.

**Linux pitfalls** (troubleshooting.md): Chrome "does not start as root" (crbug 638180) — run as
a non-root user; MCP-client OS sandboxes can prevent Chrome from creating its own sandbox (use
`--browser-url` to an externally started Chrome); **needs a real Google Chrome / Chrome for
Testing install** — it does not download a browser itself the way Playwright does (point
`--executablePath` at Playwright's Chrome-for-Testing binary to avoid a second browser; not
officially documented, see uncertain section). File tools restricted to the OS temp dir unless
the client negotiates MCP roots or `--filesystemRoot` is set.

---

## 3. Mobile on Linux

### 3.0 Hard facts first

- **The iOS Simulator does not exist on Linux.** Expo docs: "the iOS Simulator can only be
  installed on macOS. If you are developing an iOS app from a Windows or a Linux machine, you need
  a physical iOS device or Expo Simulators"
  (https://docs.expo.dev/workflow/ios-simulator.md). Local iOS compilation (`npx expo run:ios`)
  also needs Xcode/macOS.
- From Linux, iOS is reachable only through: (a) a **physical iPhone** with Expo Go or a
  development build; (b) **cloud builds** (Expo Build, formerly "EAS Build") — compiles on Expo's
  macOS machines; (c) **Expo Simulators** — remote iOS Simulator / Android Emulator hosted by
  Expo (new; paid plans only, see 3.3); (d) third-party device clouds (Maestro Cloud, Mobile Next
  Cloud).
- **Android Emulator on Linux** needs: Android SDK (cmdline-tools, platform-tools = `adb`,
  `emulator`, a system image), JDK 17, and **KVM** (`/dev/kvm` readable/writable by the user) for
  usable speed; without KVM (most cloud VMs/containers, WSL without nested virt) the x86 emulator
  is impractically slow or refuses to start. Expo's Linux setup page asks for OpenJDK 17 and
  Android Studio, and "compiling a React Native app requires the Android 17 (CinnamonBun) SDK"
  (API 37) for SDK 58 (https://docs.expo.dev/workflow/android-studio-emulator.md). Disk: several
  GB. This is a heavy prerequisite for a non-developer.
- Naming change: Expo docs (llms.txt, 2026) state "**'EAS' is the older name of Expo Services.**
  EAS Build, EAS Update, EAS Submit… are now Expo Build, Expo Update, Expo Submit… the `eas`
  commands and eas.json keep their names."

### 3.1 mobile-mcp (`@mobilenext/mobile-mcp` 1.0.21)

Source: https://github.com/mobile-next/mobile-mcp

- Install: `npx @mobilenext/mobile-mcp@latest install` (detects clients incl. Claude Code;
  `--yes` for all). Manual config:

```json
{
  "mcpServers": {
    "mobile-mcp": {
      "command": "npx",
      "args": ["-y", "@mobilenext/mobile-mcp@latest"],
      "env": { "MOBILEMCP_DISABLE_TELEMETRY": "1" }
    }
  }
}
```

- **Telemetry**: "collects anonymous usage telemetry via PostHog and Scarf"; disable with
  `MOBILEMCP_DISABLE_TELEMETRY=1` or `DO_NOT_TRACK=1`.
- Prerequisites: Node 20+, Android Platform Tools (`adb`) for Android, Xcode CLT for iOS.
  Platform table: Android Emulator = "Android SDK + running emulator (`adb`)"; Android real
  device = adb + USB debugging; iOS Simulator = Xcode (macOS). The server does **not** start the
  emulator: "Start an emulator (avdmanager / emulator command)" first.
- Tools (35 **[measured]**; ~8.8k tokens of schema): device management
  (`mobile_list_available_devices`, screen size, orientation, location, clipboard), app management
  (`mobile_list_apps`, `mobile_launch_app`, `mobile_terminate_app`, `mobile_install_app` .apk/.ipa,
  `mobile_uninstall_app`, `mobile_clear_app_data`), screen (`mobile_take_screenshot`,
  `mobile_save_screenshot`, `mobile_list_elements_on_screen` — accessibility tree with
  coordinates, tap/double-tap/long-press/drag/swipe, screen recording), input
  (`mobile_type_keys`, `mobile_press_button`, `mobile_open_url`), logs
  (`mobile_get_device_logs` = logcat, crash reports), `mobile_batch_commands`, plus 4 "Mobile Next
  Cloud" tools (login, list/allocate/release remote physical devices — commercial service).
- "Accessibility-first": acts from the native accessibility tree, screenshots as fallback.
- Recorded tests: README recommends asking the agent to write the flow as a **Mobilewright** test
  (`@mobilewright/test`, `npm init mobilewright@latest`; `mobilewright` 1.0.0 on npm, Apache-2.0)
  — a Playwright-like API for mobile.
- Extras: Claude Code plugin with `/mobile-mirror` (live device pane; only in Ghostty/kitty).
- Pitfall: one README line says it can connect to "iOS Simulators on macOS/Linux" — contradicts
  the platform table (Xcode required); treat iOS-simulator-on-Linux as not available.

### 3.2 Maestro + Maestro MCP (CLI 2.13.0)

Sources: https://docs.maestro.dev/get-started/maestro-mcp ,
https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli ,
https://docs.maestro.dev/get-started/supported-platform/web-browser ,
https://github.com/mobile-dev-inc/Maestro (Apache-2.0)

- Install (Linux, "any distribution"): `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
  **Prerequisite: Java 17 or higher**, with `JAVA_HOME` pointing at it. Verify: `maestro --help`.
- MCP server is bundled in the CLI: **`maestro mcp`** (stdio). Claude Code:
  `claude mcp add maestro -- maestro mcp`. JSON:

```json
{
  "mcpServers": {
    "maestro": {
      "command": "maestro",
      "args": ["mcp"],
      "env": { "MAESTRO_CLI_NO_ANALYTICS": "true" }
    }
  }
}
```

  (Docs note that GUI clients launched from a minimal shell need the full path to `maestro` and an
  explicit `JAVA_HOME` in `env`.)
- **Analytics**: env `MAESTRO_CLI_NO_ANALYTICS` (Boolean, default false) "Disables Maestro
  analytics collection" (https://docs.maestro.dev/maestro-cli/environment-variables).
- MCP tools (9 — small surface): `list_devices` (Android emulators, iOS simulators, **and Chromium
  for web**), `inspect_screen` (view hierarchy as compact JSON), `take_screenshot`, `run` (inline
  YAML, files, or a directory with tags; validates syntax), `cheat_sheet`, `list_cloud_devices`,
  `run_on_cloud`, `get_cloud_run_status` (Maestro Cloud = paid), `open_maestro_viewer` (web viewer
  embedding the device).
- **YAML flows = reusable recorded tests**, readable by non-developers:

```yaml
# .maestro/login.yaml
appId: com.example.app        # or, for web:  url: http://localhost:3000
---
- launchApp
- tapOn: "Sign in"
- inputText: "user@example.com"
- assertVisible: "Welcome"
```

  Run with `maestro test .maestro/`. React Native: prefer `testID` (mapped to `id`).
  With Expo Go you cannot `launchApp` with your own `appId`; use `openLink` with the dev URL.
- Platforms: Android (emulators + physical devices via adb; app must already be installed), iOS
  **simulators only, macOS only**; **Web: Beta**, Chromium only (auto-downloaded on first run),
  locale fixed to en-US, "custom screen size and viewport configuration are currently preset"
  (no mobile-viewport emulation).
- On Linux therefore: Android (needs emulator/KVM or a USB phone) + web (beta).

### 3.3 Expo MCP Server and Expo Simulators

Source: https://docs.expo.dev/mcp.md (modified 2026-11-26),
https://docs.expo.dev/eas/simulators/introduction.md ,
https://docs.expo.dev/eas/simulators/limitations.md ,
https://docs.expo.dev/eas/simulators/reference/usage-and-billing.md

- **Remote** MCP server hosted by Expo: Streamable HTTP, URL `https://mcp.expo.dev/mcp`, OAuth.
  Claude Code: `claude mcp add --transport http expo https://mcp.expo.dev/mcp`, then `/mcp` to
  authenticate. JSON equivalent:

```json
{ "mcpServers": { "expo": { "type": "http", "url": "https://mcp.expo.dev/mcp" } } }
```

  The official Claude Code plugin registers it too: `claude plugin install expo@claude-plugins-official`
  (skills + MCP). `create-expo-app` now generates `AGENTS.md` and, when Claude Code is installed,
  `.claude/settings.json` enabling that plugin (opt out with `create-expo-app --no-agents-md`;
  https://docs.expo.dev/more/create-expo.md).
- Requirements: **an Expo account is required** (free account is enough for the server itself);
  project on the latest SDK; a client with remote-MCP support.
- Paid-only parts: `search_documentation` "requires an Expo Services paid plan"
  (`read_documentation` does not); cloud simulators (`simulator_*`) are billed and only on paid
  plans; sandboxes (`sandbox_*`) are "billable".
- **Server capabilities** (no local setup): docs read/search, builds (`build_list/info/logs/run/
  cancel/submit`), workflows (`workflow_*`), Expo Observe metrics/errors, Sentry issue,
  TestFlight/App Store/Play Store crashes and reviews, sandboxes, usage budgets, and cloud
  simulator control: `simulator_start/get/list/stop` + `automation_tap`,
  `automation_take_screenshot`, `automation_find_view`, `automation_type`, `automation_scroll`.
- **Local capabilities** (SDK 54+): `npx expo install expo-mcp --dev`, `npx expo login` with the
  same account, then start the dev server with **`EXPO_UNSTABLE_MCP_SERVER=1 npx expo start`**;
  reconnect the MCP server each time the dev server starts/stops. Tools: `automation_tap`,
  `automation_take_screenshot`, `automation_find_view` (by testID), `collect_app_logs` (logcat /
  syslog / JS console), `open_devtools`, `expo_router_sitemap`.
  Limitations: single dev server at a time; "iOS support for local capabilities is limited to
  simulators only" and "only available on macOS hosts" → **on Linux, local capabilities mean
  Android emulator/device only**.
- Privacy: local screenshots are "proxied through Expo MCP Server" (dev machine → Expo → client).
  Expo says it does not train models on this data.
- **Expo Simulators** (docs dated Nov 2026; commands "experimental"): remote Android Emulator /
  iOS Simulator on Expo infrastructure; "If you use Linux or Windows, Expo Simulators gives you an
  iOS Simulator." Driven with **agent-device** (Callstack, MIT, `npm i -g agent-device`,
  Node >= 22.12, `agent-device doctor`), Argent, or Appium; official skill `eas-simulator`
  (github.com/expo/skills). Limits: **paid plan only** (Starter $19/mo, Production, Enterprise;
  check with `eas simulator:availability --json`, read-only), session max 115 min, sessions keep
  billing until stopped, iOS needs a *simulator build* (.tar.gz containing .app) and Android an
  APK, or Expo Go; Fast Refresh needs Metro over a tunnel; iOS accessibility snapshots "can take
  tens of seconds".

### 3.4 Simplest fallback: Expo web preview driven by Playwright

- `npx expo start --web` (default template has a `web` script; web deps
  `react-dom react-native-web @expo/metro-runtime`). Dev server default port **8081**;
  `--port 0` picks the first free port; `--localhost` restricts to loopback (default is LAN).
  Source: https://docs.expo.dev/workflow/web.md , https://docs.expo.dev/more/expo-cli.md
- Then Playwright (CLI or MCP) with `--mobile` / `--device` against `http://localhost:8081`.
  Console, screenshots, snapshots and recorded Playwright tests all work — zero Android/iOS
  tooling.
- **Limits** (to state honestly to the user): this renders the react-native-web implementation in
  Chromium, not a native app. Native-only modules have no or different web implementations
  (camera, notifications, haptics, secure store, native navigation transitions, `@expo/ui`
  SwiftUI/Compose components, platform fonts, safe areas, keyboard behaviour, gestures feel).
  Layout is close but not identical; "works on web" does not prove "works on the phone".
  `expo-sqlite` does support web (WebAssembly build), but needs Metro configured for `.wasm`
  files and `Cross-Origin-Embedder-Policy` / `Cross-Origin-Opener-Policy` headers (for
  `SharedArrayBuffer`) on the dev server and on the web host; no full-text search in the prebuilt
  wasm (https://docs.expo.dev/versions/latest/sdk/sqlite.md#web-setup).
- **Human check on a real phone**: `npx expo start` prints a QR code; scan with Expo Go (Android:
  Play Store). If phone and computer are not on the same LAN / router blocks it:
  `npx expo install @expo/ngrok` then `npx expo start --tunnel` (ngrok-based, slower, public URL
  with entropy). Expo Go ships one SDK version; project SDK must match.
  On a **physical iPhone**, Expo Go "opens your project only when Expo CLI and Expo Go are signed
  in to the same Expo account" (`npx expo login`) — so an Expo account is needed for iOS device
  testing. How Expo Go is obtained on iOS is contradictory in the docs (see uncertain section).
- **Expo Build (EAS Build) for iOS from Linux**: `eas build --platform ios` compiles in Expo's
  cloud, no Mac needed. "Available to anyone with an Expo account" incl. the Free plan (limited
  quantity of low-priority builds per month, resets monthly, no overage charges). Installing on a
  real iPhone or shipping to the App Store requires a **$99/yr Apple Developer Program**
  membership; an iOS *simulator* build needs no Apple account but can only run on a Mac or on
  Expo Simulators (paid). Source: https://docs.expo.dev/build/setup.md ,
  https://docs.expo.dev/billing/plans.md

### 3.5 Expo SDK state (Dec 2026)

- **SDK 58** (`expo` 58.1.1): React Native 0.88, React 19.3.0, react-native-web 0.21, min Node
  22.13; Android 7+ (compileSdk 37), iOS 16.4+, Xcode 26.4+
  (https://docs.expo.dev/versions/latest.md). SDK 59 is in canary.
- `npx create-expo-app@latest` — **default template** = "Designed to build multi-screen apps.
  Includes recommended tools such as Expo CLI, **Expo Router** library and **TypeScript**
  configuration enabled." SDK 58 template deps: expo-router, `@expo/ui`, expo-image,
  expo-symbols, expo-glass-effect, react-native-reanimated 4.7, gesture-handler, screens,
  react-native-web ~0.21.4, TypeScript ~6.0.3; scripts `start`, `android`, `ios`, `web`, `lint`,
  `reset-project`. Other templates: `blank`, `blank-typescript`, `tabs`, `bare-minimum`;
  `--example <name>` for example apps.
- "Managed vs bare" and "eject" no longer exist (CNG / `npx expo prebuild`); global `expo-cli` is
  deprecated (use `npx expo`).
- Styling: Expo's Tailwind guide says Tailwind CSS itself "supports only web platform. For
  universal support, use a library such as **NativeWind** or **Uniwind**". NativeWind stable is
  still 4.2.7 (v5 is `rc`); Uniwind 1.14.0.
- Testing: unit = **jest-expo** preset (`npx expo install jest-expo jest @types/jest --dev`,
  https://docs.expo.dev/develop/unit-testing.md); e2e = **Maestro** is what Expo documents ("Run
  E2E tests on Expo Workflows with Maestro"); agent-driven verification = agent-device / Argent /
  Expo MCP automation tools.
- Expo publishes a "Build an app with an AI agent" tutorial explicitly for people "with no
  programming experience" (https://docs.expo.dev/tutorial/build-with-ai/introduction.md):
  prerequisites are a computer (macOS/Windows/Linux), **a phone on the same Wi-Fi**, an agent,
  Node LTS, Expo Go + a free Expo account. It does not ask for an emulator.

---

## 4. Dev-server management

Facts:
- Default ports: Vite 5173 (`--port`, `--strictPort`, `--host`), Next.js 3000 (`next dev -p`,
  env `PORT`), Expo/Metro 8081 (`--port`, `--port 0` = first free port).
- Vite and Next auto-increment the port when busy unless told otherwise — the *actual* port must
  be parsed from the log or forced. Forcing is more robust.
- Playwright's `webServer.reuseExistingServer: true` lets tests reuse a server the plugin started.

Suggested script design (plain bash, no new dependencies):

```bash
# --- pick a free port (Node is always present) ---
free_port() { node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'; }

# --- start (detached, own process group, pid + port + log files) ---
mkdir -p .preview
PORT=$(free_port)
case "$KIND" in
  vite) CMD="npx vite --port $PORT --strictPort --host 127.0.0.1" ;;
  next) CMD="npx next dev -p $PORT -H 127.0.0.1" ;;
  expo) CMD="npx expo start --web --port $PORT --localhost" ;;   # CI=1 disables interactive prompts
esac
CI=1 BROWSER=none setsid nohup $CMD > .preview/dev.log 2>&1 < /dev/null &
echo $! > .preview/dev.pid; echo "$PORT" > .preview/dev.port

# --- health check (poll up to 60 s, fail fast if the process died) ---
for i in $(seq 1 60); do
  kill -0 "$(cat .preview/dev.pid)" 2>/dev/null || { tail -n 30 .preview/dev.log; exit 1; }
  curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" && break
  sleep 1
done

# --- stop (kill the whole process group; npx/npm spawn children) ---
PID=$(cat .preview/dev.pid) && kill -TERM -- "-$PID" 2>/dev/null; sleep 1; kill -KILL -- "-$PID" 2>/dev/null
rm -f .preview/dev.pid .preview/dev.port
```

Notes and pitfalls:
- `setsid` makes the PID a process-group leader so `kill -- -PID` also kills the node children;
  killing only the `npx`/`npm` wrapper leaves an orphan holding the port.
- Stale pid file: always `kill -0` before trusting it, and check that `/proc/$PID/cmdline` still
  looks like the dev server before killing.
- There is a race between "pick free port" and "bind"; `--strictPort` makes Vite fail loudly
  rather than silently move. Retry once on failure.
- Expo web's first bundle is slow: the HTTP port answers before the bundle is ready; health check
  should fetch `/` and allow 60–120 s. Expo CLI is interactive (key shortcuts) — run with `CI=1`
  and stdin from `/dev/null`.
- Next.js dev refuses a second instance in the same project directory in recent versions (lock in
  `.next`); check the pid file before starting.
- Alternatives: Claude Code's own background Bash (`run_in_background`) keeps the process tied to
  the session (dies with it, output readable by Claude) — simplest, but not shared across
  sessions; `tmux new-session -d -s preview '<cmd>'` lets a human attach and read logs
  (`tmux capture-pane -p -t preview`), but tmux is an extra dependency.
- Add `.preview/`, `.playwright-cli/`, `test-results/`, `playwright-report/` to `.gitignore`.
- For a LAN phone check the server must bind to `0.0.0.0`/LAN (`--host` for Vite, `-H 0.0.0.0`
  for Next, default for Expo) — a deliberate, separate mode from the loopback-only default.

---

## 5. `check-environment` command: exact probes and install hints

Every probe is read-only and sudo-free.

```bash
# Node / npm (need Node >= 22.13; 24 LTS recommended)
node --version; npm --version
node -e 'const [M,m]=process.versions.node.split(".").map(Number);process.exit(M>22||(M===22&&m>=13)?0:1)'

# git + identity (commits fail without identity)
git --version; git config --get user.name; git config --get user.email

# OS / distro / arch / WSL / display
. /etc/os-release && echo "$ID $VERSION_ID"; uname -m
grep -qi microsoft /proc/version && echo WSL
echo "DISPLAY=${DISPLAY:-none} WAYLAND=${WAYLAND_DISPLAY:-none}"   # none => headless only
[ "$(id -u)" = 0 ] && echo "running as root: Chrome needs --no-sandbox"

# Playwright browsers
PWB="${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"
ls -d "$PWB"/chromium-* "$PWB"/chromium_headless_shell-* 2>/dev/null
npx --no-install playwright --version 2>/dev/null          # project-local Playwright?
command -v playwright-cli && playwright-cli --version
# Missing system libraries for Chromium (no sudo, prints apt command or "All system dependencies are installed.")
npx -y playwright@latest install-deps --dry-run chromium
# Or directly on the binary:
ldd "$PWB"/chromium-*/chrome-linux*/chrome 2>/dev/null | grep "not found"

# System Chrome (needed by chrome-devtools-mcp)
command -v google-chrome google-chrome-stable chromium chromium-browser

# Java (Maestro, Android builds need 17+)
java -version 2>&1 | head -1; echo "JAVA_HOME=${JAVA_HOME:-unset}"

# Android
echo "ANDROID_HOME=${ANDROID_HOME:-unset} ANDROID_SDK_ROOT=${ANDROID_SDK_ROOT:-unset}"; ls -d "$HOME/Android/Sdk" 2>/dev/null
command -v adb && adb version | head -1 && adb devices
command -v emulator || ls "${ANDROID_HOME:-$HOME/Android/Sdk}/emulator/emulator" 2>/dev/null
emulator -list-avds 2>/dev/null

# KVM (Android emulator acceleration)
[ -e /dev/kvm ] && [ -r /dev/kvm ] && [ -w /dev/kvm ] && echo "kvm ok" || echo "kvm missing or no permission"
grep -Ec '(vmx|svm)' /proc/cpuinfo        # 0 => no hardware virtualisation exposed
id -nG | grep -qw kvm || echo "user not in kvm group"

# Maestro / Expo tooling
command -v maestro && maestro --version
npx --no-install expo --version 2>/dev/null; npx --no-install expo whoami 2>/dev/null

# Misc helpers
command -v tmux && tmux -V
command -v notify-send        # desktop notifications (package libnotify); needs a session bus/desktop
command -v jq && jq --version
command -v curl; command -v lsof ss

# Resources
df -h . | tail -1; free -h | sed -n 2p
```

Local observation **[measured]** on the research machine (Ubuntu 24.04 container): Node 22.23.5,
npm 10.9.9, java/tmux/jq/git present, **no `/dev/kvm`, no adb, no notify-send**,
`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` set (so `~/.cache/ms-playwright` was absent although
browsers were installed) — the check must honour that env var.

Simple install instructions:

| Need | Ubuntu / Debian | Fedora |
|---|---|---|
| Base tools | `sudo apt update && sudo apt install -y git curl jq tmux libnotify-bin` | `sudo dnf install -y git curl jq tmux libnotify` |
| Node.js LTS | Distro packages are often too old. Use nvm (no sudo): `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh \| bash` then `nvm install --lts`; or NodeSource packages | same nvm route, or `sudo dnf install -y nodejs` if the version is >= 22.13 |
| Playwright Chromium | `npx playwright install chromium` (no sudo) then, if libs are missing, `sudo npx playwright install-deps chromium` (apt) | `npx playwright install chromium`; `install-deps` is apt-only — install libs with dnf by hand (typically `nss nspr atk at-spi2-atk cups-libs libdrm libxkbcommon mesa-libgbm alsa-lib libXcomposite libXdamage libXrandr pango`); Fedora is not an officially supported Playwright platform |
| Google Chrome (DevTools MCP) | `wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && sudo apt install -y ./google-chrome-stable_current_amd64.deb` (x86-64 only) | `sudo dnf install -y https://dl.google.com/linux/direct/google-chrome-stable_current_x86_64.rpm` |
| Java 17 | `sudo apt install -y openjdk-17-jdk` | `sudo dnf install -y java-17-openjdk-devel` (or a newer LTS JDK) |
| adb only | `sudo apt install -y adb` (older) or Google platform-tools zip | `sudo dnf install -y android-tools` |
| KVM | `sudo apt install -y qemu-kvm && sudo usermod -aG kvm $USER` (re-login) | `sudo dnf install -y @virtualization && sudo usermod -aG kvm $USER` |
| Android SDK + emulator | Android Studio (GUI wizard), or cmdline-tools + `sdkmanager "platform-tools" "emulator" "platforms;android-37.0" "system-images;android-37.0;google_apis;x86_64"` + `avdmanager create avd ...`; set `ANDROID_HOME=$HOME/Android/Sdk` and add `platform-tools`, `emulator` to PATH | same |
| Maestro | `curl -fsSL "https://get.maestro.mobile.dev" \| bash` (after Java 17) | same |

(The `apt`/`dnf` package names above are standard distro knowledge, not re-verified against
package indexes on the research date; the exact `sdkmanager` package IDs for API 37 were not
verified — see uncertain section.)

---

## 6. Default stack: facts to inform the choice (no decision here)

### 6.1 Web

**Next.js 16.4.6** — https://nextjs.org/docs/app/getting-started/installation
- `npx create-next-app@latest my-app --yes`: "The default setup enables TypeScript, Tailwind CSS,
  ESLint, App Router, and Turbopack, with import alias `@/*`, and includes `AGENTS.md` to guide
  coding agents to write up-to-date Next.js code." (Recommended-defaults prompt also lists Cache
  Components, no React Compiler, no `src/` dir — read from the `canary` docs branch.)
- Min Node 20.9. Dev server port 3000. Full-stack in one project (server components, route
  handlers, server actions) → a database can be used without a separate backend. More concepts
  (server/client boundary, caching) = more ways for generated code to go subtly wrong; needs a
  Node host (or Vercel/other adapter) for deployment unless statically exported.

**Vite 8.4.1 + React 19.3** — https://vite.dev/guide/
- `npm create vite@latest my-app -- --template react-ts` (also `react-compiler-ts`). Node 20.19+
  / 22.12+. Port 5173. Client-only SPA: simplest mental model, fastest start, static deploy
  anywhere; **no server** → secrets and a real database need a hosted backend (Supabase / Convex /
  Firebase / PocketBase) or a separate API.

**Tailwind CSS 4.3.5** — v4 is CSS-first (`@import "tailwindcss"`, `@tailwindcss/vite` plugin or
`@tailwindcss/postcss`; no `tailwind.config.js` needed). Included by create-next-app defaults.

**shadcn/ui (CLI `shadcn` 4.23.1)** — https://ui.shadcn.com/docs/cli
- `npx shadcn@latest init -t vite` (templates: next, vite, start, react-router, laravel, astro) —
  the CLI can now **scaffold the whole project**; `-d/--defaults` = `--template=next
  --preset=nova`; presets built at ui.shadcn.com/create (`init --preset <CODE>`); `--base`
  chooses `base`, `radix` or `aria` primitives; `--monorepo` option; `npx shadcn@latest add card`.
- Has its own MCP server: `npx shadcn@latest mcp init --client claude`.

**TypeScript 7.0.2** is `latest` on npm (the Go-native compiler line); the Expo SDK 58 template
still pins `typescript ~6.0.3`. Scaffolders pin their own version — do not force 7 everywhere.

### 6.2 Data layers

| Option | Runs where | Account needed? | Free tier (as read on 2026-12-02) | Notes |
|---|---|---|---|---|
| **SQLite local** (file) + **Drizzle** 0.45.4 (1.0 at rc.6) | In the app's own server process (Next.js) | **No** | n/a | Zero signup, works offline; needs a server runtime (not a pure SPA); deployment needs persistent disk or a hosted SQLite (Turso etc.). Node now has built-in `node:sqlite` (Drizzle 1.0 betas have a `node-sqlite` driver tag) |
| **Prisma** | same | No | n/a | npm `latest` currently points at **8.0.0-rc.36** (a release candidate published under `latest`; `prev` = 7.10.1) — pin deliberately |
| **Supabase** (Postgres, auth, storage, realtime) | Hosted (or local via Docker CLI) | Yes (hosted) | Free: $0, **2 active projects**, 500 MB database, 50,000 MAU, 1 GB file storage, 5 GB egress, "**Free projects are paused after 1 week of inactivity**"; Pro from $25/mo | https://supabase.com/pricing . Works from Vite SPA, Next, and Expo |
| **Convex** 1.51 (reactive DB + functions in TS) | Hosted (open-source self-host exists) | Yes (hosted) | "Free & Starter… Free or $0/month and pay as you go", 1–6 developers, 1M function calls included on Free; Professional $25 | https://www.convex.dev/pricing . Local development without an account: see uncertain section |
| **PocketBase** v0.40.6 (single Go binary, embedded SQLite, auth, realtime, admin UI) | **Local binary / self-host** | **No** | Free (MIT) | README: backward compatibility "not guaranteed before reaching v1.0.0". No managed hosting from the project itself |
| **Firebase** JS 13.4 (Firestore, Auth, Storage) | Hosted (local emulator suite needs Java) | Yes (Google account) | Spark "no-cost" plan: Firestore 1 GiB total, Auth up to 50K MAUs | https://firebase.google.com/pricing . NoSQL model; Blaze plan needs a billing card |

Observations (facts, not a decision):
- Only **local SQLite** and **PocketBase** work with *no account at all*.
- Hosted free tiers have traps for non-developers: Supabase pauses idle free projects after one
  week; all hosted options need signup + API keys in `.env`.
- A client-only Vite SPA cannot hold a SQLite file; "Vite + SQLite" implies adding a server.
  `localStorage`/IndexedDB is the only no-backend persistence for a pure SPA.

### 6.3 Mobile

- **Expo SDK 58 + React Native 0.88 + Expo Router 58 + TypeScript** is what
  `npx create-expo-app@latest` gives by default; Expo is "the official framework recommended by the
  React Native team" (Expo llms.txt; reactnative.dev says the same).
- Local data: **expo-sqlite** 58.0.18 (first-party; Drizzle has an expo-sqlite driver). No
  account needed.
- Styling: StyleSheet (default template), **NativeWind 4.2.7** (stable, Tailwind-for-RN; v5 still
  rc), **Uniwind 1.14** (also named in Expo's Tailwind guide). `@expo/ui` (native SwiftUI /
  Jetpack Compose components) is now in the default template.
- Accounts: none to scaffold, run web preview, or use Expo Go on Android over LAN; free Expo
  account for iOS-device Expo Go, Expo MCP, cloud builds; paid plan ($19+/mo) for Expo Simulators;
  Apple Developer Program ($99/yr) to install on a real iPhone via a build or publish to the App
  Store; Google Play Developer account to publish on Android.

### 6.4 Sharing code web + mobile

- **Expo universal app** (one codebase → Android, iOS, web): Expo Router handles web routing,
  static rendering, server rendering, API routes, data loaders and middleware
  (https://docs.expo.dev/router/introduction.md and `router/web/*`); web deploys via `npx expo
  export --platform web` / Expo Hosting. Single project, single dev server, and the web build
  doubles as the Playwright-testable preview. Cost: web UI is react-native-web (`<View>/<Text>`),
  so **shadcn/ui and plain Tailwind do not apply** (DOM components "won't render on native
  platforms"); web polish/SEO tooling is thinner than Next.js.
- **Monorepo** (e.g. `apps/web` Next/Vite + `apps/mobile` Expo + `packages/shared` for types,
  validation, API client): best-of-breed UI on each side, but two UIs to build and keep in sync,
  workspace tooling, and roughly double the surface for an agent and a non-developer to manage.
  shadcn CLI has a `--monorepo` option; Expo documents "Using Next.js with Expo for web"
  (https://docs.expo.dev/guides/using-nextjs.md).
- Middle path: shared hosted backend (Supabase/Convex) + two independent apps, no shared UI code.

---

## 7. Recommendation (for the plugin's "see the app" layer)

1. **Web, default eyes = `playwright-cli` + its skill, run through Bash.** It is what the
   Playwright team itself recommends for coding agents, costs ~0 context at rest (vs ~5.6k tokens
   of always-loaded MCP schemas), keeps snapshots in files, is headless by default (right for
   Linux/CLI), supports per-subagent named sessions, `--mobile`/`--device`, screenshots to files,
   console, network, and echoes Playwright code for test recording. The plugin should ship its own
   thin skill (or vendor the upstream one) with `allowed-tools: Bash(playwright-cli:*)
   Bash(npx playwright:*)`, and prefer the project-local `npx playwright cli` when Playwright
   >= 1.59 is a devDependency (no global install, version pinned by the lockfile, browsers match).
2. **Keep Playwright MCP as an optional fallback**, not default: for environments where Bash is
   sandboxed/denied or for users who prefer MCP permissions. If shipped: `--headless --isolated
   --output-dir .preview/playwright`, pinned version, consider `--snapshot-mode none`.
3. **Recorded tests = Playwright Test files** (`tests/*.spec.ts`) with `webServer` +
   `reuseExistingServer`, a desktop and a mobile project, and a few `toHaveScreenshot()` baselines
   generated on the user's machine. Use the planner's Markdown spec idea (`specs/*.md`) as the
   human-readable contract; the upstream agents (`npx playwright init-agents --loop=claude`) can
   be offered but are MCP-based and must be regenerated on each Playwright upgrade — a lighter,
   plugin-owned "plan → generate → heal" skill over the CLI is easier to keep stable.
4. **Chrome DevTools MCP = opt-in "diagnose" tool**, not always-on: it adds Lighthouse a11y/SEO
   audit, performance traces, source-mapped console stacks, CSS cascade — valuable for a
   "quality check" command — but costs ~8.7k tokens of schema, needs a real Chrome, and has
   telemetry on by default. If enabled: always `--no-usage-statistics --no-performance-crux
   --headless --isolated`, and consider its own CLI (`chrome-devtools`) + skill instead of the MCP
   for the same context reasons.
5. **Mockup comparison**: serve the HTML mockup over a local HTTP server, screenshot mockup and
   app at identical viewports (desktop + `--mobile`) into `.preview/`, have Claude Read both
   images and list differences; keep pixel-diff as a secondary, tolerant signal.
6. **Mobile on Linux, tiered** (state the tier to the user honestly):
   - Tier 0 (default, zero setup): Expo web preview (`expo start --web`) + Playwright mobile
     emulation → Claude sees layout/flows/console; **plus a human check with Expo Go via QR code**
     (`--tunnel` if LAN fails). Say clearly that web preview is not the native app.
   - Tier 1 (if `adb` + KVM + Android SDK are detected, or a USB Android phone): Android emulator
     driven by **Maestro** (`maestro mcp`, 9 tools, YAML flows double as recorded tests readable
     by non-developers) — or mobile-mcp (35 tools, ~8.8k tokens, telemetry opt-out needed) for
     free-form exploration.
   - Tier 2 (opt-in, paid, needs Expo account): Expo MCP + Expo Simulators for a real iOS
     Simulator from Linux; Expo Build for installable builds.
   - Never promise a local iOS simulator on Linux.
7. **Dev server**: plugin-owned start/stop/status script (free port via Node, `setsid`, pid + port
   + log under `.preview/`, HTTP health check, process-group kill), loopback by default, explicit
   "LAN mode" for phone checks.
8. **check-environment**: implement section 5 as one script that prints a three-level report
   (ready / web-only / missing X) and maps each gap to one copy-paste command; honour
   `PLAYWRIGHT_BROWSERS_PATH`; never run sudo itself.
9. **Telemetry defaults** for anything the plugin configures: `--no-usage-statistics`
   (+ `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS`), `MOBILEMCP_DISABLE_TELEMETRY=1`,
   `MAESTRO_CLI_NO_ANALYTICS=true`, `DO_NOT_TRACK=1`.

---

## 8. Introuvable / incertain

- **Playwright MCP / playwright-cli telemetry**: neither README mentions telemetry or usage
  statistics. Not confirmed either way from source code.
- **`--caps` values**: the option table lists only "vision, pdf, devtools" while the tools section
  documents `config`, `network`, `storage`, `testing` as opt-in caps. Assumed all are valid;
  only `vision,testing,devtools` were exercised locally (accepted, 49 tools).
- **`--browser chromium` for the MCP**: README option text lists chrome/firefox/webkit/msedge; the
  CLI env table lists `chromium` too. Not tested whether MCP default is the bundled Chromium or
  the `chrome` channel on this version (older versions defaulted to the system Chrome channel).
- **`browser_install` tool**: the "Browser installation" tools section is empty in the current
  README; whether the tool was removed or just undocumented is not confirmed.
- **Does `init-agents --loop=claude` still generate MCP-based subagents, or CLI-based ones?** The
  docs page says "collections of instructions and MCP tools" but its Claude example block shows
  `--loop=vscode` (doc inconsistency). Generated files were not inspected.
- **Chrome DevTools MCP with Playwright's Chrome-for-Testing binary** via `--executablePath`:
  plausible (Chrome for Testing is officially supported) but not tested or documented.
- **Real token cost inside Claude Code**: measured numbers are chars/4 of `tools/list`; Claude
  Code's deferred tool loading / tool search may make the at-rest cost of MCP servers much lower
  than these figures. Not measured in Claude Code itself.
- **Expo Go on physical iOS**: docs conflict. The setup page says installing Expo Go on an iOS
  device needs an Apple Developer Program subscription and `npx eas-cli@latest go` + TestFlight;
  the troubleshooting page says "For projects using the latest SDK, install Expo Go from the Apple
  App Store" and reserves `eas go` for other SDK versions; the AI tutorial says "Install Expo Go
  from the Google Play Store or Apple App Store". Whether the App Store build is on SDK 58 today
  was not verified.
- **Expo Simulators pricing per minute** and the exact free-plan build quota: not read (pricing
  page not fetched; docs say only "limited quantity of low-priority builds").
- **expo-sqlite on web**: setup requirements read (wasm + COOP/COEP headers); whether the web
  target is still labelled alpha/experimental in SDK 58 was not checked, and it was not tested.
- **Maestro latest released version**: 2.13.0 comes from the repo's `gradle.properties` and
  CHANGELOG on `main` (an "Unreleased" section sits above it); the GitHub "latest release" tag
  could not be queried.
- **mobile-mcp on Linux**: no explicit KVM/SDK version requirements in the README; the "iOS
  Simulators on macOS/Linux" line contradicts its own platform table. Not tested (no adb/KVM on
  the research machine).
- **Android emulator without KVM**: stated from general knowledge, not from a page read today;
  exact `sdkmanager` package IDs for API 37 not verified.
- **apt/dnf package names** in section 5: standard names, not checked against package indexes
  today; the nvm version in the install URL (v0.40.3) was not re-verified.
- **Next.js defaults**: read from the `canary` branch docs (16.6 canary), not the 16.4.6 tag;
  "Cache Components" in the recommended defaults may differ on stable.
- **Tailwind v4 install commands**: tailwindcss.com docs source could not be fetched (404 on the
  guessed raw path); v4 statements are from prior knowledge + npm version only.
- **Convex without an account** (anonymous local dev) and **Supabase local via Docker**: not
  verified today.
- **Prisma `latest` = 8.0.0-rc.36**: taken as-is from the npm registry; unusual (an rc under
  `latest`) — could be a publishing mistake.
- **Firebase Spark limits** beyond Firestore 1 GiB / Auth 50K MAU: page parsed only roughly.
- **GitHub stars / last-commit dates**: GitHub API unavailable in the session.
- Fetched vendor docs (Expo, Maestro/GitBook) embed "agent instructions" blocks (submit feedback,
  query endpoints). They were ignored as untrusted page content; the plugin's own doc-fetching
  should do the same.
