# raihan0x1/skills

Two standalone skills for coding agents. Install either one or both. The local helpers use Node.js 20+.

- [Ask Raihan](./skills/ask-raihan/SKILL.md) compares the skills on your machine and remembers which provider fits each job.
- [Recast](./skills/recast/SKILL.md) audits an interface, helps you decide what to change, and tests the implemented result. Try a working HTML design first or work directly in the app.

## Quick start

```text
/ask-raihan setup
/ask-raihan Which skill should I use to find a flaky test?
/recast Redesign the orders page. Let me try it in HTML first.
/recast Polish the checkout form in place and test the payment error state.
```

In Codex use `$ask-raihan setup`, `$ask-raihan <task>` or `$recast <task>`.

## Installation

### 1. Get the skills

<details open>
<summary><strong>All 4 Agents (Antigravity, Claude Code, Codex, OpenCode)</strong></summary>

```bash
npx skills add raihan0x1/skills --skill ask-raihan recast \
  -g -a antigravity claude-code codex opencode --symlink -y
```

To update later:

```bash
npx skills update -g --source raihan0x1/skills --discover
```

</details>

<details>
<summary><strong>Single agent, editable copy, or pinned commit</strong></summary>

```bash
# Pick one agent (or omit -a to choose interactively)
npx skills add raihan0x1/skills -a <agent>

# Copy editable files pinned to an exact commit
npx skills add https://github.com/raihan0x1/skills/tree/<full-sha>/skills/recast --copy
```

</details>

<details>
<summary><strong>Optional third-party packs</strong></summary>

These are examples. Ask Raihan works with the skills already available to your agent.

```bash
# 1. Engineering & productivity lifecycle (Matt Pocock — 27 skills)
npx skills add mattpocock/skills \
  --skill ask-matt code-review codebase-design diagnosing-bugs domain-modeling \
    grill-me grill-with-docs grilling handoff implement implement-spec \
    improve-codebase-architecture pr prototype research retro \
    setup-matt-pocock-skills tdd teach to-questionnaire to-spec to-tickets \
    triage wait-what wayfinder wizard writing-for-agents \
  -g -a antigravity claude-code codex opencode --symlink -y

# 2. Precision engineering & prose cleanup (Cursor pstack — 5 standalone gems)
npx skills add cursor/plugins \
  --skill blast-radius benchmark-checklist correct typescript-best-practices unslop \
  -g -a antigravity claude-code codex opencode --symlink -y

# 3. Quality contracts, adversarial doubt & prod observability (Addy Osmani — 3 gems)
npx skills add addyosmani/agent-skills \
  --skill constraint-driven-development doubt-driven-development observability-and-instrumentation \
  -g -a antigravity claude-code codex opencode --symlink -y

# 4. This repo (Ask Raihan and Recast)
npx skills add raihan0x1/skills --skill ask-raihan recast \
  -g -a antigravity claude-code codex opencode --symlink -y
```

*(Plus optional plugins: [`dietrichgebert/ponytail`](https://github.com/dietrichgebert/ponytail) and Google Chrome's `modern-web-guidance`.)*

</details>

### 2. Invoke the skill in your agent

Skills **do not auto-sync between agents on their own**. Install or link the complete skill directory for each agent you use. Ask Raihan is invoked explicitly.

| Agent | Global skill paths | Project skill paths | Manual-only gate (`ask-raihan`) | Manual invoke |
|---|---|---|---|---|
| **Antigravity** | `~/.gemini/config/skills/` *(+ plugins)* | `.agents/skills/` *(also `.agent/`, `_agents/`, `_agent/`)* | `disable-model-invocation: true` in `SKILL.md` | `/ask-raihan` |
| **Codex** | `~/.agents/skills/`, `~/.codex/skills/` | `.agents/skills/` | `policy.allow_implicit_invocation: false` in `agents/openai.yaml` | `$ask-raihan` |
| **Claude Code** | `~/.claude/skills/` *(needs symlink from `~/.agents/skills/`)* | `.claude/skills/` | `disable-model-invocation: true` in `SKILL.md` | `/ask-raihan` |
| **OpenCode** | `~/.agents/skills/`, `~/.config/opencode/skills/`, `~/.claude/skills/` | `.agents/skills/`, `.opencode/skills/`, `.claude/skills/` | `disable-model-invocation: true` in `SKILL.md` *(per OpenCode docs; note: in `opencode run` v2.6.6, explicit `skill` tool invocation loaded `ask-raihan` while plain `/ask-raihan` did not expand as a slash command)* | Explicit `skill` tool load *(in `opencode run`)* |

## Ask Raihan

1. Run `/ask-raihan setup` or start with a task. The first substantive task triggers setup automatically. Your agent reads the available shared, runtime, enabled plugin and workspace skills and groups them by outcome.
2. Direct substitutes get the same test case and success criteria. You see the provider, reasoning, coverage and gaps. A unique provider needs no contest. Untested comparisons stay provisional.
3. Ask about a task to get a command, the reason for the pick and any useful alternative. Asking for a recommendation leaves the task unexecuted. Simple questions can skip skill selection.

Choices stay in `~/.agents/ask-raihan/` per agent, with separate profiles for workspaces that add skills. Changes to the collection trigger a refresh of affected decisions. Setup never installs, removes or rewrites your skills. See [setup and evidence](./skills/ask-raihan/references/setup.md) for the distinction between the inventory script and the agent's evaluation.

## Recast

1. **Audit** the current flow and its states. Each finding has evidence, user impact, a standard and a way to test the fix.
2. **Choose a direction** through [an interview](./skills/recast/references/audit-and-direction.md) with a recommendation and trade-offs at each decision. Plan [polish](./skills/recast/references/senior-craft-recipes.md) before making app edits.
3. **Implement** the agreed scope. Polish alone preserves the structure. Redesign has two paths.

   | Path | What happens |
   |---|---|
   | [Design First](./skills/recast/references/design-before-code.md) | Try offline HTML under `.recast/mockups/`. Request revisions and approve the latest version before app changes. Use an embedded preview when supported, a right-hand browser pane in Orca, or the default browser from a local terminal. Headless sessions provide the path. |
   | Direct Code | Implement the agreed changes in real components and state, skipping the mockup. |

4. **Run [QA](./skills/recast/references/stateful-qa-critic.md)** on every path. Exercise real actions, inspect the rendered result and check wiring, accessibility, responsiveness and performance. Fix failures and retest. Only `PASS` clears the gate. Missing evidence is `UNVERIFIED`, a missing prerequisite is `BLOCKED`, and a demonstrated defect is `FAIL`. No before/after image comparison is required.

Recast works without a reference pack. A [private reference vault](./skills/recast/references/reference-vault.md) is optional. Promoting a tested result requires explicit opt-in.

## License Scope & Third-Party Attribution

- **`recast` (MIT for original Recast contributions only):** Original code, scripts, and prose authored by Raihan for `recast` (plus Recast-dedicated test/CI files `scripts/check-recast.mjs`, `scripts/test-recast-core.mjs`, `scripts/test-recast-flow.mjs`, `.github/workflows/recast.yml`, and the `# Recast pagination` section of `CONSTRAINTS.md`) are licensed under the **MIT License** — see [`skills/recast/LICENSE`](./skills/recast/LICENSE) and [`skills/recast/NOTICE.md`](./skills/recast/NOTICE.md). Commercial use, modification, and redistribution are permitted under MIT for those original portions.
- **Third-party adapted material inside `recast` retains its original license:**
  - [`heydamir/unslop`](https://github.com/heydamir/unslop) by Damir Sokolovsky (`@heydamir`) — **CC-BY-4.0** (not re-licensed under MIT; modifications and warranty disclaimer noted in `skills/recast/NOTICE.md`).
  - [`pbakaus/impeccable`](https://github.com/pbakaus/impeccable) (`Copyright 2025 Paul Bakaus`) and [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md) — **Apache-2.0** (full license text bundled in [`skills/recast/LICENSES/Apache-2.0.txt`](./skills/recast/LICENSES/Apache-2.0.txt); modification notices included).
  - [`emilkowalski/skills`](https://github.com/emilkowalski/skills), [`Dammyjay93/interface-design`](https://github.com/Dammyjay93/interface-design), [`jakubkrehel/skills`](https://github.com/jakubkrehel/skills), [`Trystan-SA/product-engineer-skills`](https://github.com/Trystan-SA/product-engineer-skills), and [`Leonxlnx/taste-skill`](https://github.com/Leonxlnx/taste-skill) — **MIT** (full copyright and MIT permission notices preserved in `skills/recast/NOTICE.md`).
- **Other skills & repository files (NOT covered by `skills/recast/LICENSE`):** `skills/ask-raihan/`, `scripts/check-drift.mjs`, `scripts/test-ask-raihan.mjs`, `scripts/test-curation.mjs`, `AGENTS.md`, and general non-Recast repository files are **not** automatically placed under MIT by `skills/recast/LICENSE`; their license status remains unchanged unless separately licensed by the author.
- **External third-party skills (not bundled):** Optional packs shown in installation commands above (`mattpocock/skills` MIT, `addyosmani/agent-skills` MIT, `dietrichgebert/ponytail` MIT, Chrome `modern-web-guidance`, and `cursor/plugins`) are not included in this repository and remain governed by their upstream licenses. Note: `cursor/plugins` has **no license file declared in its GitHub repository root** as of 2026-12-20 — verify upstream terms before commercial use.
- **Local BYO Reference Vaults (never published):** Any machine-local packs under `~/.agents/vaults/recast/` (including purchased design kits) stay private on the user's machine and are never redistributed here.

---

## Verification & Security

Use the [CI prerequisites](./.github/workflows/recast.yml) for the Chromium tests. The full checks cover curation, evidence, privacy, UI interactions and pagination.

```bash
node scripts/test-recast-core.mjs
node scripts/test-ask-raihan.mjs
node scripts/check-recast.mjs
node scripts/check-drift.mjs
skillspector scan ./skills/recast --no-llm
skillspector scan ./skills/ask-raihan --no-llm
```
