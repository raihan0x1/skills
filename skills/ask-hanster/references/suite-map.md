# Hanster Suite Map (6 Stages + Anytime)

All 14 skills use unique one-word names (except `ask-hanster` and `setup-hanster`) to prevent collisions across Claude Code, Codex, Antigravity, and OpenCode.

- **Orchestrator** (`disable-model-invocation: true`, `allow_implicit_invocation: false`): zero standing context cost until typed. May call **Worker** skills; never calls another **Orchestrator**.
- **Worker** (model-invoked): deep single-job discipline, usable directly or invoked by an **Orchestrator**.

## Anytime (2 Orchestrators)

| Skill | Tier | Status | Core job |
|---|---|---|---|
| `/ask-hanster` | Orchestrator | Shipped (Wave 1) | Front-desk mentor, workflow runner, mixed-task splitter, external skill evaluator |
| `/setup-hanster` | Orchestrator | Shipped (Wave 1) | Once-per-project stack detector and **Project Blueprint** writer |

## 6 Lifecycle Stages (5 Orchestrators + 7 Workers)

| Stage | Skill | Tier | Status | Core job |
|---|---|---|---|---|
| **1. Plan** | `xray` | Worker | Shipped (Wave 2) | Trace live code mechanics, git/PR history (`why`), primary-source research, progressive diagrams |
| **1. Plan** | `/compass` | Orchestrator | Shipped (Wave 2) | Reframe vague ideas into expert terms, run frontier decision interviews, update `GLOSSARY.md` & ADRs |
| **1. Plan** | `/slice` | Orchestrator | Shipped (Wave 2) | Synthesize seam-first specs and vertical-slice tickets with explicit dependencies |
| **2. Design** | `blueprint` | Worker | Planned (Wave 3) | Deep module shape, data types first, competing designs, throwaway logic prototypes |
| **2. Design** | `recast` | Worker | Shipped | UI/UX audit, bespoke visual direction, Design First HTML mockups, single-pass implementation, live browser QA |
| **3. Build** | `forge` | Worker | Shipped (Wave 2) | Vertical-slice implementation, agreed-seam TDD, smallest-complete-change ladder, parallel worktrees |
| **3. Build** | `repro` | Worker | Shipped (Wave 2) | Red-loop-first debugging, attack-the-premise after 2 failed fixes, benchmarked performance work |
| **4. Test** | `prove` | Worker | Shipped (Wave 2) | Live-app evidence, mutation/test-gap checks, project-local `verify-<app>` harness generator |
| **4. Test** | `verdict` | Worker | Shipped (Wave 2) | Unbiased 6-dimension + spec review, proof-backed blast radius, PR security checks |
| **5. Deploy** | `/launch` | Orchestrator | Planned (Wave 3) | Visual evidence PRs, review-loop babysitting, human-step bash wizards, rollout & rollback plans |
| **6. Maintain** | `/checkup` | Orchestrator | Planned (Wave 3) | Whole-repo health audit, architecture deepening report, `shortcut:` debt ledger, observability & issue intake |
| **6. Maintain** | `/evolve` | Orchestrator | Planned (Wave 3) | Turn recurring mistakes into structural gates (architecture → types/lint/hooks → tests → standards) and prune dead prose |

## Non-Skill Guardrails (Layer 3)

| Guardrail | Location | Job |
|---|---|---|
| Global standing rules | `rules/AGENTS.md` | Smallest-complete-change ladder, `shortcut:` debt, core engineering principles, Stop Points |
| Project Blueprint | Created per repo by `/setup-hanster` | `AGENTS.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md` (UI), `docs/agents/tracker.md`, lazy `GLOSSARY.md` & `docs/adr/` |
| Codebase Map | `scripts/codebase-map.mjs` | Zero-dependency `<2KB` export/symbol map so agents reuse existing helpers first |
| Security Guard Hooks | `hooks/guard-*.mjs` | Fail-open deterministic guards blocking secret reads, out-of-repo deletes, and unprotected main/force pushes |
| Stack Guides | Planned (Wave 3) | On-demand stack references (TypeScript/React, Python, Postgres, Rust) adding zero entries to the global skill menu |
