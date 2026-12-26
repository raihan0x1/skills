# ![raihan0x1/hanster](./docs/skills.svg)

A self-contained engineering skill suite for coding agents — built to turn vibe coding into disciplined software craft across the 6-stage lifecycle (`Plan → Design → Build → Test → Deploy → Maintain`) with zero dependency on third-party engineering packs.

[Install](#install) · [All 14 skills](#all-14-skills) · [Agent setup](#agent-setup) · [Panduan Bahasa Indonesia](./docs/panduan.md)

## How the 14 skills fit together

```mermaid
flowchart TB
    subgraph ANY["Anytime — front desk & repo setup"]
        ask(["/ask-hanster<br/>mentor & workflow runner"])
        setup(["/setup-hanster<br/>once-per-repo blueprint"])
    end

    subgraph S1["1. Plan"]
        xray["xray<br/>read code & history"]
        compass(["/compass<br/>decision interview"])
        slice(["/slice<br/>spec & vertical slices"])
    end

    subgraph S2["2. Design"]
        blueprint["blueprint<br/>code shape"]
        recast["recast<br/>UI & mockups"]
    end

    subgraph S3["3. Build"]
        forge["forge<br/>build slices"]
        repro["repro<br/>debug & benchmark"]
    end

    subgraph S4["4. Test"]
        prove["prove<br/>live-artifact proof"]
        verdict["verdict<br/>independent review"]
    end

    subgraph S5["5. Deploy"]
        launch(["/launch<br/>PR, rollout & rollback"])
    end

    subgraph S6["6. Maintain"]
        checkup(["/checkup<br/>whole-repo audit"])
        evolve(["/evolve<br/>turn mistakes into gates"])
    end

    ask -. "guides any stage" .-> xray
    xray --> compass --> slice
    xray -. "bug or slowness" .-> repro
    slice --> blueprint & recast
    blueprint & recast --> forge
    forge & repro --> prove & verdict
    prove & verdict --> launch
    launch --> checkup & evolve
    checkup -. "chosen finding feeds back to Plan" .-> compass

    classDef userTyped fill:#1d4ed8,stroke:#60a5fa,stroke-width:2px,color:#ffffff
    classDef agentAuto fill:#0f766e,stroke:#5eead4,stroke-width:1.5px,color:#ffffff
    classDef stageBox fill:transparent,stroke:#8b949e,stroke-width:1.2px,stroke-dasharray:4 3

    class ask,setup,compass,slice,launch,checkup,evolve userTyped
    class xray,blueprint,recast,forge,repro,prove,verdict agentAuto
    class ANY,S1,S2,S3,S4,S5,S6 stageBox
```

- **Blue pill with `/` (7 Orchestrators):** You type the command yourself (`/name` in Claude Code and Antigravity, `$name` in Codex, or load via the `skill` tool in OpenCode). Zero standing context cost until invoked (`disable-model-invocation: true`).
- **Teal box without `/` (7 Workers):** You can invoke them directly, and the agent may also use them on its own when a task matches.

| Stage | Skills | Tier |
| --- | --- | --- |
| **Anytime** | [`/ask-hanster`](#ask-hanster), [`/setup-hanster`](#setup-hanster) | 2 Orchestrators (0 standing tokens) |
| **1. Plan** | [`xray`](#xray), [`/compass`](#compass), [`/slice`](#slice) | 1 Worker + 2 Orchestrators |
| **2. Design** | [`blueprint`](#blueprint) *(code)*, [`recast`](#recast) *(UI)* | 2 Workers |
| **3. Build** | [`forge`](#forge), [`repro`](#repro) | 2 Workers |
| **4. Test** | [`prove`](#prove), [`verdict`](#verdict) | 2 Workers |
| **5. Deploy** | [`/launch`](#launch) | 1 Orchestrator |
| **6. Maintain** | [`/checkup`](#checkup), [`/evolve`](#evolve) | 2 Orchestrators |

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

## All 14 Skills

### Anytime

#### `/ask-hanster`

Guided front-desk mentor and workflow runner across all 6 stages. Use it when unsure which skill fits, juggling a mixed request, or vetting an external skill URL; skip it when you already know the exact skill or only need a 1-line tweak. You get either a short stage recommendation with one copyable prompt (no edits), a step-by-step run pausing only at the three **Stop Points** (plan agreed, push/release, irreversible actions) with context-boundary advice, or a `Skip`, `Absorb idea`, or `Keep as Tool Skill` verdict.

> **Example:** `/ask-hanster Fix the checkout coupon bug, add CSV invoice export, and audit this repo.`
> **Next:** Splits all three into order, explains why, starts step 1, and pauses only at Stop Points.

[Skill instructions](./skills/ask-hanster/SKILL.md) · [Suite map](./skills/ask-hanster/references/suite-map.md) · [Phase boundaries](./skills/ask-hanster/references/phase-boundaries.md)

#### `/setup-hanster`

Once-per-repo onboarding that detects your stack (TypeScript/React, Python, Postgres/Supabase, Rust), UI surface, verified commands, tracker, and legacy third-party agent clutter, then writes a tailored **Project Blueprint** without touching global config. Run it inside a repository to set up Hanster or clean older boilerplate (`.impeccable/`, `skills-lock.json`, local third-party `.agents/skills/*` while preserving Hanster `verify-*` harnesses, old `docs/agents/*`, duplicated `CLAUDE.md`); use `/evolve` later to adjust rules. After one grouped approval checklist, removed files are backed up outside the repo and you get `AGENTS.md`, `CODING_STANDARDS.md`, optional `CONSTRAINTS.md`, `DESIGN.md` (UI repos), and `docs/agents/tracker.md`.

> **Example:** `/setup-hanster Set up this storefront repo and keep our CODING_STANDARDS.md.`
> **Next:** Audits stack and legacy files silently, then shows an approval checklist before touching anything.

[Skill instructions](./skills/setup-hanster/SKILL.md) · [Blueprint templates](./skills/setup-hanster/references/blueprint-templates.md)

### 1. Plan

#### `xray`

Strictly read-only codebase walkthrough, git/PR history lookup, primary-source library research, and plain-language explanation. Use it before editing unfamiliar code or when asking how something works, why it was built that way, or where new code belongs; use `/checkup` for a whole-repo health audit or `repro` to debug a live bug. You get a 1–3 sentence direct answer backed by `file:line` citations, commits or ADRs separated into facts, inferences, and unknowns, progressive diagrams for multi-part flows, and concrete edit implications (callers, invariants, tests) with zero file changes.

> **Example:** `Use xray to explain invoice tax calculation and why rates are stored per line item.`
> **Next:** Traces callers with `file:line` citations, checks `git log` and ADRs, and lists invariants to keep.

[Skill instructions](./skills/xray/SKILL.md)

#### `/compass`

Turns raw ideas into shared engineering understanding before writing code. Its strength is relentless design-tree interviewing: after reading the repo first, it asks numbered frontier questions (with recommendations) across as many rounds as needed until every open decision and edge case is settled. Use it before new features or fuzzy changes; jump to `/slice` if decisions are settled, or `recast` for UI polish. You get a settled-decision summary (plus a **What I need from you** list with free/local options when external keys, services, or decisions are needed), terms added to `GLOSSARY.md`, qualifying 3-gate ADRs in `docs/adr/`, or a multi-session **Decision Map** — with zero code edits.

> **Example:** `/compass Add team seat billing; not sure how mid-cycle upgrades should work.`
> **Next:** Reads billing code, then grills you round by round until zero decisions remain.

[Skill instructions](./skills/compass/SKILL.md) · [Domain formats](./skills/compass/references/domain-formats.md)

#### `/slice`

Turns settled decisions into a seam-first spec and thin vertical tracer-bullet slices sized to one fresh context window each. Use it right after `/compass` for multi-step features or risky expand–contract migrations; run `/compass` first if choices remain open, or `blueprint` when comparing module architectures. You agree on 1–2 test seams first, review a compact spec (problem, observable behavior, contracts, five likely failure inputs, out of scope), and after Stop Point approval get dependency-ordered tickets (`Blocked by:` and per-slice user prerequisites) in your tracker or `.scratch/<feature>/` ready for `forge` or `recast`.

> **Example:** `/slice Turn our settled seat-billing decisions into a spec and slices in .scratch/seat-billing.`
> **Next:** Proposes test seams, drafts the spec and ordered slices (riskiest unknown first), and waits for approval.

[Skill instructions](./skills/slice/SKILL.md) · [Slice templates](./skills/slice/references/slice-templates.md)

### 2. Design

#### `blueprint`

Designs code architecture before implementation: core data shapes first (illegal states unrepresentable), deep modules behind small interfaces, 2–3 competing "design-it-twice" sketches when lock-in is high, and throwaway logic prototypes when running a sketch beats debating. Use it when code crosses module boundaries or adds shared state; use `recast` for UI/UX design or page mockups, and skip it for small local edits. You get a settled data shape, concise interface outline, rejected alternatives, any 3-gate ADR candidate, and an optional decoupled prototype on `prototype/<name>`, pausing before `/slice` or `forge`.

> **Example:** `Use blueprint to design a notification queue supporting both email and webhook senders.`
> **Next:** Checks callers, compares 2–3 distinct interfaces, recommends one clean shape and seam, and waits for approval.

[Skill instructions](./skills/blueprint/SKILL.md) · [Design patterns](./skills/blueprint/references/design-patterns.md)

#### `recast`

End-to-end UI engineering: live audit, first-principles visual direction (external URLs/HTML are inspected live in a browser), one-decision-at-a-time interview, polish plan, single-pass build, and 4-pillar live QA. Use it for frontend audits, polish, redesigns, landing pages, accessibility/dark-mode fixes, or UI prototypes; use `blueprint` for code architecture or `prove` for non-UI checks. Pick **Polish only**, **Design First** (offline HTML mockups in `.recast/mockups/` with bundled local fonts, revised until approved), or **Direct Code**. Every path ends in live QA reporting `PASS`, `FAIL`, `BLOCKED`, or `UNVERIFIED`.

> **Example:** `Use recast to audit the Orders page in dark mode, test Escape/Enter in the page-size menu, findings only.`
> **Next:** Runs DOM/wiring probes and keyboard checks, lists prioritized defects with evidence, and stops without editing code.

[Skill instructions](./skills/recast/SKILL.md) · [Audit & direction](./skills/recast/references/audit-and-direction.md) · [Creative synthesis](./skills/recast/references/creative-synthesis.md) · [Design First](./skills/recast/references/design-before-code.md) · [Craft recipes](./skills/recast/references/senior-craft-recipes.md) · [Landing pages](./skills/recast/references/persuade-pages.md) · [QA critic](./skills/recast/references/stateful-qa-critic.md)

### 3. Build

#### `forge`

Builds features, vertical slices, or refactors using the smallest-complete-change ladder (reuse in-repo helpers and stdlib first), vertical red→green TDD at agreed seams, and optional parallel worktrees for multi-slice specs. Use it when requirements are clear; use `repro` to debug or optimize speed, and `recast` for UI craft. You get minimal working code with callers and fixtures updated, behavior tests proven red then green, pruned starter config when relevant, full check output, and a summary of `proven` work and any `shortcut:` notes.

> **Example:** `Use forge to implement slice 01 of seat billing at the billing service seam.`
> **Next:** Checks exports, writes one failing test, builds the smallest passing slice, and runs checks.

[Skill instructions](./skills/forge/SKILL.md) · [Testing discipline](./skills/forge/references/testing-discipline.md)

#### `repro`

Evidence-first debugging and performance diagnosis. Requires a fast failing repro command before theorizing, stops after two failed fixes sharing one assumption to **attack the premise**, fixes the root cause across sibling callers, and verifies speedups with alternating A/B benchmarks (5+ trials, median and range). Use it for bugs, flakes, regressions, or slowness; use `forge` for features or `xray` just to read code. You get a secret-redacted repro, root-cause fix, regression test proven to fail without the fix (or vetted benchmarks), and clean before/after output.

> **Example:** `Use repro to debug why CSV export drops rows with commas in customer names.`
> **Next:** Builds a minimal failing test, fixes sibling CSV paths, proves the test fails without it, and reports output.

[Skill instructions](./skills/repro/SKILL.md) · [Benchmark checklist](./skills/repro/references/benchmark-checklist.md)

### 4. Test

#### `prove`

Verifies changes on the real running artifact (CLI, local API/DB, or browser) before claiming done, checks the diff for boundary test gaps and tautological assertions via mutation sanity ("able to fail"), and can generate or maintain a project-local `verify-<app>` harness. Use it after coding and before a PR; pair with `verdict` for code review and `recast` for UI visual/a11y QA. You get fresh post-edit outputs mapped to requirements — labeled `proven`, `failed`, `blocked`, or `unverified` — plus fixed test gaps or a proven `.agents/skills/verify-<app>/SKILL.md`.

> **Example:** `Use prove to verify the CSV export endpoint on the local server and check test gaps.`
> **Next:** Boots the server with trapped cleanup, tests boundary inputs and HTTP errors, mutation-checks tests, and reports status.

[Skill instructions](./skills/prove/SKILL.md) · [Verify harness guide](./skills/prove/references/verify-harness-guide.md)

#### `verdict`

Independent, read-only code review of a diff, branch, or PR across two unmerged axes: **Axis A** (6-dimension quality, security, concurrency, tests, speed, lean) with proof-backed blast radius outside the diff, and **Axis B** (spec compliance). Supports multi-model teardown on risky changes. Use it before merging; use `/checkup` for whole-repo audits or `prove` for live checks. You get numbered plain-language findings (**Must fix**, **Should fix**, **Nice to have**, **Spec**) with concrete failing cases and fixes, ending in `Ship.` or `Fix <numbers> first.` without editing code.

> **Example:** `Use verdict to review seat-billing against main and .scratch/seat-billing/spec.md.`
> **Next:** Reads the raw diff and spec first, traces untouched callers, and returns numbered findings with a verdict.

[Skill instructions](./skills/verdict/SKILL.md) · [Review rubric](./skills/verdict/references/review-rubric.md)

### 5. Deploy

#### `/launch`

Shepherds verified branches from PR authoring through rollout and rollback safety. Use it after `prove` and `verdict` pass to write a PR body, babysit an open PR (conflicts → CI → review threads), generate idempotent bash wizards (`bash -n` checked) for human-only secret/dashboard steps, or draft rollout checklists; never use it to skip testing or review. You get a visual PR summary, Before/After evidence, Two-way vs One-way Merge Danger, blast radius, and rollback/smoke steps — pausing at Stop Points before any push, merge, publish, or deploy.

> **Example:** `/launch Prepare the PR body, rollout checklist, and rollback steps for seat-billing.`
> **Next:** Verifies checks are fresh, drafts the PR body and rollback plan, then waits before pushing.

[Skill instructions](./skills/launch/SKILL.md) · [Release templates](./skills/launch/references/release-templates.md)

### 6. Maintain

#### `/checkup`

Read-only whole-repo health audit answering "what is wrong with this repo?". Runs up to four scans: 6-dimension quality/risk audit, `shortcut:` debt ledger (flagging markers missing an upgrade trigger), churn-scoped architecture deepening survey, and observability plus live-verified bug/issue intake. Use it periodically, on inherited repos, or to triage bug reports; use `verdict` for one PR diff, `xray` to learn code, or `/evolve` for recurring process mistakes. You get up to 20 numbered findings, debt/deepening summaries, and a handoff of your chosen finding to **Plan** (`/compass`) or **Build** (`repro`) (or `Healthy. Nothing to fix.`).

> **Example:** `/checkup Audit this bookstore API repo and list shortcut debt missing triggers.`
> **Next:** Maps entry points read-only, prints numbered findings, and asks which one enters Plan.

[Skill instructions](./skills/checkup/SKILL.md) · [Audit checklist](./skills/checkup/references/audit-checklist.md)

#### `/evolve`

Retrospective and structural self-improvement. Mines current or cross-project/cross-agent sessions, commits, or PR reviews for recurring failure classes (2+ occurrences or 1 severe near-miss) and converts them into the strongest durable gate — architecture → types/lint/hooks → behavior tests → `CODING_STANDARDS.md` → prose last — while pruning stale doc bloat. Use it after repeated mistakes; use `/checkup` for product code audits and `/setup-hanster` for initial repo setup. You get ranked proposals showing evidence, target gate level, exact change, and verification plan, pausing before editing any rule, hook, or skill.

> **Example:** `/evolve Three PRs missed tenant filters on new queries; turn this into a gate and trim AGENTS.md.`
> **Next:** Traces evidence, proposes a type/test gate plus doc cuts, and waits for your approval.

[Skill instructions](./skills/evolve/SKILL.md) · [Gate hierarchy](./skills/evolve/references/gate-hierarchy.md) · [Session sources](./skills/evolve/references/session-sources.md)

## Non-Skill Guardrails

Short standing principles and mechanical safety checks stay outside the skill menu:

- [`rules/AGENTS.md`](./rules/AGENTS.md) — compact global standing rules (smallest-complete-change ladder, `shortcut:` debt convention, evidence-first debugging, Stop Points + Unattended / AFK Runs).
- [`scripts/codebase-map.mjs`](./scripts/codebase-map.mjs) — zero-dependency `<2KB` symbol map so agents reuse existing helpers before writing new code.
- [`hooks/`](./hooks/) — fail-open guard hooks for all four agents (OpenCode through the `opencode-guards.mjs` plugin): hard `deny` on secret/Keychain reads (`guard-secrets.mjs`) and catastrophic root/home deletes; interactive `ask` on Claude Code (`deny` on Codex, Antigravity, and OpenCode) for out-of-workspace deletes (`guard-delete-outside.mjs`) and main/force pushes (`guard-protected-push.mjs`), with transparent wrapper unwrapping (`rtk`, `sudo`, `env`).
- [`guides/`](./guides/) — on-demand Stack Guides (`typescript-react.md`, `python.md`, `postgres-supabase.md`, `rust.md`) loaded only when touching that stack, adding zero entries to the global skill menu.

## Agent setup

| Agent | In chat |
| --- | --- |
| Codex | `$<skill-name>` (e.g. `$ask-hanster`, `$compass`, `$recast`) followed by your task |
| Claude Code and Antigravity | `/<skill-name>` (e.g. `/ask-hanster`, `/compass`, `/recast`) followed by your task |
| OpenCode | Load any skill with the `skill` tool, then give it your task |

<details>
<summary><strong>How skills and hooks map across agents</strong></summary>

- **Claude Code** — `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` (auto-updates from GitHub), or symlinks in `~/.claude/skills/`.
- **Codex** — `.codex-plugin/plugin.json` + `.agents/plugins/marketplace.json` (auto-updates at startup), or symlinks in `~/.agents/skills/`.
- **Antigravity** — root `plugin.json` + `rules/AGENTS.md` + `hooks.json` + `skills/` (`agy plugin install`), or symlinks in `~/.gemini/config/skills/`.
- **OpenCode** — symlinks in `~/.config/opencode/skills/` or `npx skills add raihan0x1/hanster`; guards load from `~/.config/opencode/plugins/hanster-guards.js` (`install.mjs --with-hooks`).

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

- **Hanster Suite** — Raihan's original Hanster Suite skills, rules, hooks, scripts, and tests are MIT-licensed; see [`skills/ask-hanster/NOTICE.md`](./skills/ask-hanster/NOTICE.md) for license scope and third-party MIT attributions (`ponytail`, `mattpocock/skills`, `pstack`, `super-board`, `addyosmani/agent-skills`).
- **Recast** — Raihan's original Recast contributions and the specific tests, CI and documentation listed in [NOTICE.md](./skills/recast/NOTICE.md) are covered by the [Recast MIT license](./skills/recast/LICENSE). Adapted material keeps its original terms; see the [credits and modification notices](./skills/recast/NOTICE.md) for CC BY 4.0, Apache 2.0 and MIT sources, and the [bundled Apache 2.0 license](./skills/recast/LICENSES/Apache-2.0.txt).

Unrelated repository files and external Tool Skills remain outside these scoped licenses under their own terms.
