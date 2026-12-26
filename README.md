# ![raihan0x1/hanster](./docs/skills.svg)

A self-contained engineering skill suite for coding agents — built to turn vibe coding into disciplined software craft across the 6-stage lifecycle (`Plan → Design → Build → Test → Deploy → Maintain`) with zero dependency on third-party engineering packs.

- **[Ask Hanster](#ask-hanster)** (`/ask-hanster`) is the guided front-desk mentor and workflow runner across all 6 stages.
- **[Setup Hanster](#setup-hanster)** (`/setup-hanster`) runs once per repository to detect its stack and prepare a tailored Project Blueprint.
- **Full 6-Stage Craft Skills:** `xray`, `/compass`, `/slice`, `blueprint`, `recast`, `forge`, `repro`, `prove`, `verdict`, `/launch`, `/checkup`, and `/evolve`.

### Complete Suite Map (14 / 14 skills shipped)

| Stage | Skills | Tier |
| --- | --- | --- |
| **Anytime** | `/ask-hanster`, `/setup-hanster` | 2 Orchestrators (0 standing tokens) |
| **1. Plan** | `xray`, `/compass`, `/slice` | 1 Worker + 2 Orchestrators |
| **2. Design** | `blueprint` *(code)*, `recast` *(UI)* | 2 Workers |
| **3. Build** | `forge`, `repro` | 2 Workers |
| **4. Test** | `prove`, `verdict` | 2 Workers |
| **5. Deploy** | `/launch` | 1 Orchestrator |
| **6. Maintain** | `/checkup`, `/evolve` | 2 Orchestrators |

## Install

With **Node.js 20+**, choose either a native agent plugin (with auto-update on Claude Code and Codex) or the local symlink installer for all four agents.

```bash
# Local symlink install (instant updates on edit across Claude Code, Codex, Antigravity, OpenCode)
node scripts/install.mjs --dry-run
node scripts/install.mjs --with-global-rule --with-hooks
```

<details>
<summary><strong>Native plugin &amp; Skills CLI install</strong></summary>

- **Claude Code** (auto-updates via `.claude-plugin/marketplace.json`):
  ```bash
  /plugin marketplace add raihan0x1/hanster
  /plugin install hanster-skills@hanster-skills
  ```
- **Codex** (auto-updates at startup via `.agents/plugins/marketplace.json`):
  ```bash
  codex plugin marketplace add raihan0x1/hanster
  codex plugin add hanster-skills@hanster-skills
  ```
- **Antigravity** (native plugin with `skills/`, `rules/AGENTS.md`, `hooks.json`):
  ```bash
  agy plugin install https://github.com/raihan0x1/hanster
  ```
- **Skills CLI** (any compatible agent):
  ```bash
  npx skills add raihan0x1/hanster -g -a antigravity claude-code codex opencode --symlink -y
  ```

</details>

[Agent setup](#agent-setup) · [Install options](./docs/installation.md) · [Suite map](./skills/ask-hanster/references/suite-map.md) · [Glossary](./GLOSSARY.md) · [ADRs](./docs/adr/)

## Ask Hanster

Type `/ask-hanster` in **Claude Code** or **Antigravity**, `$ask-hanster` in **Codex**, or load `ask-hanster` in **OpenCode**. It has zero standing token cost until invoked.

- **Ask where to start:** `/ask-hanster Which stage fits a flaky login bug?` — gives a clear recommendation, 1–3 sentence rationale, and one copyable prompt without editing files.
- **Run real work:** `/ask-hanster fix the login bug, add CSV export, and audit this repo` — splits mixed requests, explains the order briefly, runs installed Worker Skills, and pauses only at the three **Stop Points** (after a plan is agreed, before push/release, before irreversible actions).
- **Evaluate an external skill link:** `/ask-hanster https://github.com/owner/repo — do we need this?` — reads the skill and replies with an honest `Skip`, `Absorb idea`, or `Keep as Tool Skill` verdict.

[Skill instructions](./skills/ask-hanster/SKILL.md) · [Suite map](./skills/ask-hanster/references/suite-map.md) · [Phase boundaries](./skills/ask-hanster/references/phase-boundaries.md)

## Setup Hanster

Run `/setup-hanster` **inside a project repository** (not globally). It silently inspects the repo's stack (TypeScript/React, Python, Postgres/Supabase, Rust), UI surface, test/lint commands, tracker, and any legacy third-party agent footprints (Matt Pocock `docs/agents/*` boilerplate, `.impeccable/`, `skills-lock.json`, local `.agents/skills/*`, old `.opencode/` plugins), then presents one confirmation checklist to back up and replace legacy clutter and establish the tailored **Project Blueprint**:

- `AGENTS.md` (repo map, verified commands, repo-only rules; links `@AGENTS.md` from `CLAUDE.md` when needed)
- `CODING_STANDARDS.md` (judgement-call standards for code review; mechanical rules stay in linters)
- `CONSTRAINTS.md` (non-negotiable quality contracts, when applicable)
- `DESIGN.md` (UI repos only, seeded from real in-repo fonts/tokens/routes for `recast`)
- `docs/agents/tracker.md` (optional, when using GitHub/GitLab/Gitea/Linear/local tickets)

[Skill instructions](./skills/setup-hanster/SKILL.md) · [Blueprint templates](./skills/setup-hanster/references/blueprint-templates.md)

## Non-Skill Guardrails

Short standing principles and mechanical safety checks stay outside the skill menu:

- [`rules/AGENTS.md`](./rules/AGENTS.md) — compact global standing rules (smallest-complete-change ladder, `shortcut:` debt convention, evidence-first debugging, Stop Points + Unattended / AFK Runs).
- [`scripts/codebase-map.mjs`](./scripts/codebase-map.mjs) — zero-dependency `<2KB` symbol map so agents reuse existing helpers before writing new code.
- [`hooks/`](./hooks/) — fail-open dual-protocol (Claude Code / Codex + Antigravity) guard hooks: hard `deny` on secret/Keychain reads (`guard-secrets.mjs`) and catastrophic root/home deletes; interactive `ask` on Antigravity/Claude (`deny` on Codex) for out-of-workspace deletes (`guard-delete-outside.mjs`) and main/force pushes (`guard-protected-push.mjs`), with transparent wrapper unwrapping (`rtk`, `sudo`, `env`).
- [`guides/`](./guides/) — on-demand Stack Guides (`typescript-react.md`, `python.md`, `postgres-supabase.md`, `rust.md`) loaded only when touching that stack, adding zero entries to the global skill menu.

## Recast

Start with the screen and one action to test. You can stop at the audit.

```text
$recast Audit the Orders page.
In dark mode, test Escape and
Enter in the page size menu.
Report findings only.
```

For this menu, **Escape** should close it, keep the old value and return focus to the control. **Enter** should apply the highlighted value.

Recast shows the evidence and a way to test each fix. If you want changes, it works through the design with you one decision at a time.

| Goal | What to ask for |
| --- | --- |
| [Polish](./skills/recast/references/senior-craft-recipes.md) | “Keep the layout. Fix the spacing and focus ring on the shared menu.” |
| [Design First](./skills/recast/references/design-before-code.md) | “Redesign the orders page. Let me try it in HTML before you edit the app.” |
| Direct Code | “Use the agreed layout in the real orders table. Skip the mockup.” |

**Design First** saves offline interactive HTML in `.recast/mockups/` with bundled local fonts, full in-scope pages, and live motion checked before preview. Try it locally, request revisions and approve the latest version before Recast edits the app.

After implementation, Recast retests live flows, accessibility (including dark-mode text contrast, webfont loading, reveal visibility and keyboard focus), responsive layout and performance. Only `PASS` clears the check. A reproduced defect is `FAIL`, a missing prerequisite is `BLOCKED` and missing evidence is `UNVERIFIED`.

Recast originates visual systems, asymmetric layouts and data-bound centerpieces from first principles — no external reference pack needed. When you supply URLs, HTML files or screenshots, it inspects them live in a browser before synthesizing.

[Audit and direction](./skills/recast/references/audit-and-direction.md) · [Creative synthesis](./skills/recast/references/creative-synthesis.md) · [Landing pages](./skills/recast/references/persuade-pages.md) · [QA checklist](./skills/recast/references/stateful-qa-critic.md) · [Skill instructions](./skills/recast/SKILL.md)

## Agent setup

| Agent | In chat |
| --- | --- |
| Codex | `$ask-hanster`, `$setup-hanster`, or `$recast` followed by your task |
| Claude Code and Antigravity | `/ask-hanster`, `/setup-hanster`, or `/recast` followed by your task |
| OpenCode | Load `ask-hanster`, `setup-hanster`, or `recast` with the `skill` tool, then give it your task. |

<details>
<summary><strong>How skills and hooks map across agents</strong></summary>

- **Claude Code** — `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` (auto-updates from GitHub), or symlinks in `~/.claude/skills/`.
- **Codex** — `.codex-plugin/plugin.json` + `.agents/plugins/marketplace.json` (auto-updates at startup), or symlinks in `~/.agents/skills/`.
- **Antigravity** — root `plugin.json` + `rules/AGENTS.md` + `hooks.json` + `skills/` (`agy plugin install`), or symlinks in `~/.gemini/config/skills/`.
- **OpenCode** — symlinks in `~/.config/opencode/skills/` or `npx skills add raihan0x1/hanster`.

All 7 Orchestrator skills (`/ask-hanster`, `/setup-hanster`, `/compass`, `/slice`, `/launch`, `/checkup`, `/evolve`) set `disable-model-invocation: true` and `agents/openai.yaml` `allow_implicit_invocation: false`, keeping standing context overhead at zero until invoked.

</details>

## Run the checks

From a clone of this repository, use the [CI setup](./.github/workflows/recast.yml) for Playwright and Chromium. The Recast command includes the core tests and [pagination checks](./CONSTRAINTS.md).

```bash
node scripts/check-suite.mjs
node scripts/test-hanster.mjs
node scripts/check-recast.mjs
```

<details>
<summary><strong>Optional local plugin &amp; security checks</strong></summary>

```bash
agy plugin validate --strict .
skillspector scan ./skills/ask-hanster --no-llm
skillspector scan ./skills/setup-hanster --no-llm
skillspector scan ./skills/recast --no-llm
```

</details>

## Licenses

- **Hanster Suite** — Raihan's original Hanster Suite skills, rules, hooks, scripts, and tests are covered by the root [MIT license](./LICENSE); see [`skills/ask-hanster/NOTICE.md`](./skills/ask-hanster/NOTICE.md) for license scope and third-party MIT attributions (`ponytail`, `mattpocock/skills`, `pstack`, `super-board`, `addyosmani/agent-skills`).
- **Recast** — Raihan's original Recast contributions and the specific tests, CI and documentation listed in [NOTICE.md](./skills/recast/NOTICE.md) are covered by the [Recast MIT license](./skills/recast/LICENSE). Adapted material keeps its original terms; see the [credits and modification notices](./skills/recast/NOTICE.md) for CC BY 4.0, Apache 2.0 and MIT sources, and the [bundled Apache 2.0 license](./skills/recast/LICENSES/Apache-2.0.txt).

The root license does not relicense adapted third-party material or the bundled fonts in `skills/recast/examples/fonts/` (SIL Open Font License 1.1). Unrelated repository files and external Tool Skills also remain outside these scoped licenses under their own terms.
