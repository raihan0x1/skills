# raihan0x1/skills

Curated AI coding agent skills I use across **Antigravity, Claude Code, Codex, and OpenCode** — managed via [`npx skills`](https://github.com/vercel-labs/skills).

Most skill collections either drown you in overlapping slash commands or produce generic, timid UIs that fall apart on real data. This repo keeps only two high-leverage skills that sit on top of a wider curated stack: a zero-tool meta-router to pick the right workflow fast, and an end-to-end Senior UI/UX & Frontend Design-Engineering skill with deterministic verification.

## Installation (30-second setup)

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
<summary><strong>Full Curated Stack (Optional — what <code>/ask-raihan</code> routes across)</strong></summary>

Audited across 137+ skills from Matt Pocock, Cursor `pstack`, Addy Osmani, Ponytail, Impeccable, Hallmark, UI-UX Pro Max, Uizze, and Anti-Slop:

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

# 4. This repo (meta-router + Senior UI/UX & Frontend Design-Engineering)
npx skills add raihan0x1/skills --skill ask-raihan recast \
  -g -a antigravity claude-code codex opencode --symlink -y
```

*(Plus optional plugins: [`dietrichgebert/ponytail`](https://github.com/dietrichgebert/ponytail) and Google Chrome's `modern-web-guidance`.)*

</details>

### 2. No-vault workflow & optional extras for `recast`

- **Works out-of-the-box without a vault:** `recast` works cleanly without any local reference vault by guiding Phase 2 directly from [`references/audit-and-direction.md`](./skills/recast/references/audit-and-direction.md) (5 "Wow" Levers, 10 Golden Rules, Visitor Modes, OKLCH parity, and 20 Wave-2 anti-slop checks). `vault-sync.mjs --recommend` validates surface/polarity strictly, skips stale or empty local entries, and falls back transparently to `audit-and-direction.md`.
- **Local BYO Reference Vault & Opt-In Shipped Examples (Optional):** Drop your own curated design packs in `~/.agents/vaults/recast/` or save verified Recast ships locally via `example-vault.mjs promote --opt-in` so future runs reuse your proven winners (zero automatic uploads or model retraining). Local packs and purchased kits are never included in this repository.
- **Automated Vision Gate (Optional, Opt-In):** Set `RECAST_VISION_API_KEY` (or `TYPESAFE_API_KEY`) AND pass `--allow-external-upload` (or `RECAST_ALLOW_EXTERNAL_VISION=1`) to enable `visual-gate.mjs` external scoring on non-private captures. By default (and without explicit opt-in), `recast` stays 100% local with zero external upload.

### 3. Cross-agent discovery & activation (single source of truth)

Both skills ship as a **single `SKILL.md`** per skill (with a 6-line [`agents/openai.yaml`](./skills/ask-raihan/agents/openai.yaml) metadata policy file for Codex on `ask-raihan`) so you never duplicate routing or engineering rules per agent. However, discovery paths and manual-only activation differ by client — **skills do not auto-sync between agents on their own** unless linked/installed into each target agent's path (e.g., via `npx skills ... --symlink` or project `.agents/skills/`):

| Agent | Global skill paths | Project skill paths | Manual-only gate (`ask-raihan`) | Manual invoke |
|---|---|---|---|---|
| **Antigravity** | `~/.gemini/config/skills/` *(+ plugins)* | `.agents/skills/` *(also `.agent/`, `_agents/`, `_agent/`)* | `disable-model-invocation: true` in `SKILL.md` | `/ask-raihan` |
| **Codex** | `~/.agents/skills/`, `~/.codex/skills/` | `.agents/skills/` | `policy.allow_implicit_invocation: false` in `agents/openai.yaml` | `$ask-raihan` |
| **Claude Code** | `~/.claude/skills/` *(needs symlink from `~/.agents/skills/`)* | `.claude/skills/` | `disable-model-invocation: true` in `SKILL.md` | `/ask-raihan` |
| **OpenCode** | `~/.agents/skills/`, `~/.config/opencode/skills/`, `~/.claude/skills/` | `.agents/skills/`, `.opencode/skills/`, `.claude/skills/` | `disable-model-invocation: true` in `SKILL.md` *(per OpenCode docs; note: in `opencode run` v2.6.6, explicit `skill` tool invocation loaded `ask-raihan` while plain `/ask-raihan` did not expand as a slash command)* | Explicit `skill` tool load *(in `opencode run`)* |

### 4. Ready to go

Run `/ask-raihan` (or `$ask-raihan` in Codex) whenever you want to route a task, or let `recast` trigger automatically on UI redesigns and frontend craft work.

---

## Why These Skills Exist

### #1: Too Many Skills, Wrong Tool for the Job

**The Problem.** Once you install 30+ skills across multiple packs, two things go wrong: agents burn tokens invoking heavy multi-step workflows for simple questions, or they reach for the wrong overlapping tool (`code-review` vs `ponytail-review` vs `/blast-radius`, `/unslop` vs `recast`, `/retro` vs `/correct`).

**The Fix** is [`/ask-raihan`](./skills/ask-raihan/SKILL.md) — a Layer-0 meta-router over your curated stack plus live local/workspace skills.

> [!TIP]
> `/ask-raihan` follows four strict ground rules:
> - **Availability-aware routing** — stays zero-tool for simple tasks and already-visible `(auto)` skills, and checks installed folder names before recommending `(manual)` or optional third-party skills so it never assumes every user has the full stack
> - **No-skill fast path** — tells you *"No skill needed — ask directly"* (with a 1-line reason) for plain questions or tiny edits
> - **Route only, never execute** — recommends exact installed `(manual)` and `(auto)` steps without prematurely running them (and marks absent curated picks as optional)
> - **Same-chat chain handoff** — tracks progress on subsequent turns across multi-step chains (`Chain 1/2 done — Next: ...`)

### #2: AI-Built UIs Look Like Slop (and Break Under Real Data)

**The Problem.** Coding agents default to generic "vibe-coded" layouts, timid color tweaks, unpaginated tables, misaligned row actions, low-contrast dark surfaces, and zero motion polish — or they stall by quizzing you on CSS architecture and icon libraries before shipping a single pixel.

**The Fix** is [`recast`](./skills/recast/SKILL.md) — an all-in-one Senior UI/UX & Frontend Design-Engineering skill (v8) that works out-of-the-box without a vault (using its principle-based direction framework or optional local BYO/shipped examples) with an interactive **Design Before Code** HTML blueprint workflow (or Direct Code 1-screen pilot), non-negotiable frontend engineering fundamentals, and deterministic 4-pillar + anti-drift verification.

<details>
<summary><strong>How the Recast loop works</strong></summary>

1. **Brief Capture & Silent Pareto Baseline (`<90s`):** Captures the product brief (mode, surface, domain, polarity, constraints), runs `slop-scan.mjs --before` to map Shared Primitive Owners and UX/slop issues, saves an isolated wiring snapshot (`dropped=0`), and captures settled Before baselines.
2. **Domain/Theme Direction Selection & Human-First Checkpoint:** Runs `vault-sync.mjs --recommend <surface> --polarity <...> --domain "<...>"` (preferring usable local BYO/shipped winners, skipping stale/empty entries, and falling back transparently to `audit-and-direction.md` when no usable local match exists). Asks only **3 plain-language questions** (Depth, Workflow: **Design First** vs **Direct Code**, Visual Direction — zero jargon) and locks `DESIGN.md` to 1 primary visual anchor.
3. **Phase 2.5 — Design Before Code *(Design First path)*:** Generates a zero-CDN vanilla HTML/CSS/JS blueprint in `.recast/mockups/` (locally excluded via `git rev-parse --git-path info/exclude`, shared `tokens.css`/`shared.css`/`motion.js`, `index.html` hub, and `<page>.html` per page — 100% of pages when `<= 6` routes, module-batched when `> 6`). Runs `dom-audit.mjs` pre-check before hand-off and lets you click, test animations, and revise freely until you approve.
4. **Shared Primitives, Slicing / One-Screen Pilot & Scale-Out:** Upgrades tokens and shared primitive owners, then slices the approved HTML blueprint onto real framework components and live state (zero raw copy-paste) — or runs the **1-screen pilot** iterative visual critique on **Direct Code** — preserving existing confirmations, semantics, and wiring (`dropped=0`).
5. **4-Pillar Validation, Visual Gate, Anti-Drift Blind Critic & Opt-In Examples:** Runs `dom-audit.mjs` on every route (desktop + mobile, Light & Dark, open-state pickers), verifies Flows, Accessibility, Responsiveness, and Performance, runs same-polarity visual verification + Blind Senior Critic (checking After vs Before AND After vs approved HTML on Design First) + mandatory post-fix verification, cleans up or archives `.recast/mockups/`, and optionally lets you save passing ships locally via `--opt-in`.

</details>

---

## Reference

Skills split on one axis: who can invoke them. **User-invoked** skills only run when you explicitly type them (e.g. `/ask-raihan`). **Model-invoked** skills can be invoked by you *or* picked up automatically by the agent when the task fits.

**User-invoked**

- **[ask-raihan](./skills/ask-raihan/SKILL.md)**: Layer-0 meta-router over the curated Best-of-the-Best skill stack (Matt Pocock, Cursor `pstack`, Addy Osmani, Ponytail, Recast, `modern-web-guidance`, plus local/workspace skills) with cross-pack overlap disambiguation and same-chat chain handoff.

**Model-invoked**

- **[recast](./skills/recast/SKILL.md)**: All-in-one Senior UI/UX & Frontend Design-Engineering skill (v8) with Design Before Code HTML blueprints, vault-free principle-based directions, 1-screen pilot visual critique, senior frontend craft, 4-pillar deterministic & anti-drift QA, and opt-in local example promotion.
  - **Progressive references:** [`audit-and-direction.md`](./skills/recast/references/audit-and-direction.md) · [`design-before-code.md`](./skills/recast/references/design-before-code.md) · [`senior-craft-recipes.md`](./skills/recast/references/senior-craft-recipes.md) · [`stateful-qa-critic.md`](./skills/recast/references/stateful-qa-critic.md) · [`reference-vault.md`](./skills/recast/references/reference-vault.md)
  - **Zero-dependency scripts:** [`slop-scan.mjs`](./skills/recast/scripts/slop-scan.mjs) · [`vault-sync.mjs`](./skills/recast/scripts/vault-sync.mjs) · [`example-vault.mjs`](./skills/recast/scripts/example-vault.mjs) · [`privacy-gate.mjs`](./skills/recast/scripts/privacy-gate.mjs) · [`dom-audit.mjs`](./skills/recast/scripts/dom-audit.mjs) · [`visual-gate.mjs`](./skills/recast/scripts/visual-gate.mjs)
  - **License & notices (Recast-scoped):** [`skills/recast/LICENSE`](./skills/recast/LICENSE) · [`skills/recast/NOTICE.md`](./skills/recast/NOTICE.md) · [`skills/recast/LICENSES/Apache-2.0.txt`](./skills/recast/LICENSES/Apache-2.0.txt)

---

## License Scope & Third-Party Attribution

- **`recast` (MIT for original Recast contributions only):** Original code, scripts, and prose authored by Raihan for `recast` (plus Recast-dedicated test/CI files `scripts/check-recast.mjs`, `scripts/test-recast-core.mjs`, `.github/workflows/recast.yml`, and the `# Recast pagination` section of `CONSTRAINTS.md`) are licensed under the **MIT License** — see [`skills/recast/LICENSE`](./skills/recast/LICENSE) and [`skills/recast/NOTICE.md`](./skills/recast/NOTICE.md). Commercial use, modification, and redistribution are permitted under MIT for those original portions.
- **Third-party adapted material inside `recast` retains its original license:**
  - [`heydamir/unslop`](https://github.com/heydamir/unslop) by Damir Sokolovsky (`@heydamir`) — **CC-BY-4.0** (not re-licensed under MIT; modifications and warranty disclaimer noted in `skills/recast/NOTICE.md`).
  - [`pbakaus/impeccable`](https://github.com/pbakaus/impeccable) (`Copyright 2025 Paul Bakaus`) and [`google-labs-code/design.md`](https://github.com/google-labs-code/design.md) — **Apache-2.0** (full license text bundled in [`skills/recast/LICENSES/Apache-2.0.txt`](./skills/recast/LICENSES/Apache-2.0.txt); modification notices included).
  - [`emilkowalski/skills`](https://github.com/emilkowalski/skills), [`Dammyjay93/interface-design`](https://github.com/Dammyjay93/interface-design), [`jakubkrehel/skills`](https://github.com/jakubkrehel/skills), [`Trystan-SA/product-engineer-skills`](https://github.com/Trystan-SA/product-engineer-skills), and [`Leonxlnx/taste-skill`](https://github.com/Leonxlnx/taste-skill) — **MIT** (full copyright and MIT permission notices preserved in `skills/recast/NOTICE.md`).
- **Other skills & repository files (NOT covered by `skills/recast/LICENSE`):** `skills/ask-raihan/`, `scripts/check-drift.mjs`, `scripts/test-ask-raihan.mjs`, `AGENTS.md`, and general non-Recast repository files are **not** automatically placed under MIT by `skills/recast/LICENSE`; their license status remains unchanged unless separately licensed by the author.
- **External third-party skills (not bundled):** Optional packs shown in installation commands above (`mattpocock/skills` MIT, `addyosmani/agent-skills` MIT, `dietrichgebert/ponytail` MIT, Chrome `modern-web-guidance`, and `cursor/plugins`) are not included in this repository and remain governed by their upstream licenses. Note: `cursor/plugins` has **no license file declared in its GitHub repository root** as of 2026-12-20 — verify upstream terms before commercial use.
- **Local BYO Reference Vaults (never published):** Any machine-local packs under `~/.agents/vaults/recast/` (including purchased design kits) stay private on the user's machine and are never redistributed here.

---

## Verification & Security

Run all zero-dependency core tests (self-tests, no-vault fallback, reference selection, quality criteria, privacy, concurrency), full Playwright pagination/Select regression, drift checks, and static skill security scans locally:

```bash
node scripts/test-recast-core.mjs
node scripts/test-ask-raihan.mjs
node scripts/check-recast.mjs
node scripts/check-drift.mjs
skillspector scan ./skills/recast --no-llm
skillspector scan ./skills/ask-raihan --no-llm
```
