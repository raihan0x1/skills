# Hanster Suite Map (6 Stages + Anytime — 14 / 14 Shipped)

All 14 skills use unique one-word names (except `ask-hanster` and `setup-hanster`) to prevent collisions across Claude Code, Codex, Antigravity, and OpenCode.

- **Orchestrator** (`disable-model-invocation: true`, `allow_implicit_invocation: false`): zero standing context cost until typed. May call **Worker** skills; never calls another **Orchestrator**.
- **Worker** (model-invoked): deep single-job discipline, usable directly or invoked by an **Orchestrator**.

## Anytime (2 Orchestrators)

| Skill | Tier | Status | Core job |
|---|---|---|---|
| `/ask-hanster` | Orchestrator | Shipped | Front-desk mentor, workflow runner, mixed-task splitter, external skill evaluator |
| `/setup-hanster` | Orchestrator | Shipped | Per-project stack detector, legacy third-party audit/takeover, and **Project Blueprint** writer |

## 6 Lifecycle Stages (5 Orchestrators + 7 Workers)

| Stage | Skill | Tier | Status | Core job |
|---|---|---|---|---|
| **1. Plan** | `xray` | Worker | Shipped | Trace live code mechanics, git/PR history (`why`), primary-source research, progressive diagrams |
| **1. Plan** | `/compass` | Orchestrator | Shipped | Reframe vague ideas into expert terms, run frontier decision interviews, update `GLOSSARY.md` & ADRs |
| **1. Plan** | `/slice` | Orchestrator | Shipped | Synthesize seam-first specs and vertical-slice tickets with explicit dependencies |
| **2. Design** | `blueprint` | Worker | Shipped | Deep module shape, data types first, competing designs, throwaway logic prototypes |
| **2. Design** | `recast` | Worker | Shipped | UI/UX audit, bespoke visual direction, Design First HTML mockups, single-pass implementation, live browser QA |
| **3. Build** | `forge` | Worker | Shipped | Vertical-slice implementation, agreed-seam TDD, smallest-complete-change ladder, parallel worktrees |
| **3. Build** | `repro` | Worker | Shipped | Red-loop-first debugging, attack-the-premise after 2 failed fixes, benchmarked performance work |
| **4. Test** | `prove` | Worker | Shipped | Live-app evidence, mutation/test-gap checks, project-local `verify-<app>` harness generator |
| **4. Test** | `verdict` | Worker | Shipped | Unbiased 6-dimension + spec review, proof-backed blast radius, PR security checks |
| **5. Deploy** | `/launch` | Orchestrator | Shipped | Visual evidence PRs, review-loop babysitting, human-step bash wizards, rollout & rollback plans |
| **6. Maintain** | `/checkup` | Orchestrator | Shipped | Whole-repo health audit, architecture deepening report, `shortcut:` debt ledger, observability & issue intake |
| **6. Maintain** | `/evolve` | Orchestrator | Shipped | Turn recurring mistakes into structural gates (architecture → types/lint/hooks → tests → standards) and prune dead prose |

## Non-Skill Guardrails & Stack Guides (Layer 3)

| Guardrail | Location | Job |
|---|---|---|
| Global standing rules | `rules/AGENTS.md` | Smallest-complete-change ladder, `shortcut:` debt, core engineering principles, Stop Points & Unattended / AFK Runs |
| Project Blueprint | Created per repo by `/setup-hanster` | `AGENTS.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md` (UI), `docs/agents/tracker.md`, lazy `GLOSSARY.md` & `docs/adr/` |
| Codebase Map | `scripts/codebase-map.mjs` | Zero-dependency `<2KB` export/symbol map so agents reuse existing helpers first |
| Security Guard Hooks | `hooks/guard-*.mjs` | Fail-open deterministic guards: hard `deny` on secrets & catastrophic deletes; interactive `ask` on Claude Code only (`deny` on Antigravity, Codex, and OpenCode) for outside deletes & main/force pushes |
| Stack Guides (on-demand) | `guides/{typescript-react,python,postgres-supabase,rust}.md` | Concise stack references loaded only when working on that stack (zero extra items in global skill menu) |
