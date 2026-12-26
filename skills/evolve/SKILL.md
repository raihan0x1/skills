---
name: evolve
description: Retrospective and structural self-improvement. Mines recurring agent or team mistakes (2+ occurrences) and converts them into the strongest durable gate (architecture, types/lint/hooks, tests, review standards, then prose last) while pruning stale instruction bloat.
disable-model-invocation: true
---

# Evolve

Answer in the user's language. Improve the **engineering environment, checks, and skills** so the same class of mistake cannot repeat — never just pile more prose onto `AGENTS.md`.

Read [gate-hierarchy.md](./references/gate-hierarchy.md) for the enforcement ladder, reviewer-vs-implementer placement rule, and prose-pruning checklist. When asked to mine a session from another project or agent, read [session-sources.md](./references/session-sources.md) first.

## 1. Mine Real Evidence (Skip One-Off Glitches)

When the user points to another chat, project, or agent transcript, locate and read that session via [session-sources.md](./references/session-sources.md) instead of guessing from memory; otherwise inspect the current session, recent commits, reverts, and PR review comments for **recurring failure classes** (2+ occurrences, or 1 severe near-miss):
- Places where the agent got lost navigating the codebase,
- Mechanical mistakes that slipped past missing lint, typecheck, or hook checks,
- Judgement mistakes that kept showing up during review,
- Skill triggers that missed, over-fired, or wasted tokens without improving results,
- Stale, contradicted, or redundant lines bloating `AGENTS.md`, `CLAUDE.md`, or skills.

Skip trivial one-time typos — only propose changes that pay off across future sessions.

## 2. Pick the Highest Gate That Works

Route every recurring mistake to the **strongest durable level** (top wins):

1. **Architecture / Data Model:** reshape the API or type so the illegal state cannot be constructed.
2. **Deterministic Gate (Types, Lint, CI, or Guard Hook):** catch mechanical rules automatically with zero token cost.
3. **Behavior Test:** add a regression test locking the invariant — and **prove the new check fails on the real past mistake** before trusting it.
4. **Review Standard (`CODING_STANDARDS.md`):** place human-judgement rules here so the low-context-pressure reviewer (`verdict`) enforces them instead of crowding the implementer's `AGENTS.md`.
5. **Prose / Skill Edit (Last Resort):** tighten a skill trigger, navigation pointer, or `AGENTS.md` line only when levels 1–4 cannot enforce it — using positive, concrete instructions and zero duplication.

## 3. Prune Dead Prose (`no-prose` Hygiene)

Whenever reviewing agent docs (`AGENTS.md`, `CLAUDE.md`, `CODING_STANDARDS.md`, or skills):
- Inventory file byte counts and flag rules that are already enforced by linters/types (delete the prose duplicate),
- Flag stale pointers to renamed files or retired tools,
- Propose deleting prose that adds token cost without observable benefit (and test high-stakes skill edits against real past tasks with and without the change before keeping them).

## 4. Stop Point — Present Ranked Proposals First

Present findings ordered **most severe first**, showing for each item:
- **Recurring pattern** (exact evidence: session event, commit, or PR thread),
- **Target level** (`Architecture` / `Lint-Hook` / `Test` / `CODING_STANDARDS` / `Skill-Prose` / `Delete bloat`),
- **Exact proposed change** and **how to verify it catches the old mistake**.

**Wait for explicit user approval** before editing any rule, lint config, hook, or skill file (keep rule/skill changes in their own clean commit separate from feature code). Once approved changes are applied and verified, end with the concrete next command (`Next: /launch` to ship the commit, or return to the feature task; use `$` on Codex).
