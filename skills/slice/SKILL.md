---
name: slice
description: Turn an agreed conversation or decision map into a seam-first spec and cut it into tracer-bullet vertical slices (tickets/tasks) with explicit blocking order, ready for building.
disable-model-invocation: true
---

# Slice

Answer in the user's language. Synthesize what is already settled into a crisp **spec** and thin **vertical slices** — do not re-interview decisions that are already agreed.

Read [slice-templates.md](./references/slice-templates.md) for output shapes. Keep `/compass → /slice` in one unbroken context window when possible so primary-source reasoning stays intact.

## 1. Load project context

Inspect `GLOSSARY.md`, `docs/adr/`, `CONSTRAINTS.md`, and `docs/agents/tracker.md` (if present). Use the repo's exact domain terms and respect its tracker setup (GitHub, GitLab, Gitea, Linear, or local `.scratch/<feature>/` files).

## 2. Agree on test seams first

Before writing prose, sketch the **test seams** where behavior will be verified (prefer existing high-leverage seams; aim for 1–2 seams rather than testing every internal helper):
- Name each seam,
- State what classes of bugs it catches and what it leaves uncovered,
- Confirm with the user if any seam is non-obvious.

## 3. Synthesize the Spec

Write a tight spec covering:
1. **Problem & Goal** (why this exists, 2–3 sentences).
2. **Observable Behavior / User Stories** (concrete flows and acceptance criteria verifiable by running the app or tests).
3. **Key Decisions & Seams** (domain contracts, data shapes, and agreed test seams — keep durable by avoiding brittle line numbers; include exact shapes only when distilled from code or a validated prototype).
4. **Five Likely Failure / Edge Inputs** (concrete empty, boundary, concurrent, malformed, or interrupted cases the build must test).
5. **Out of Scope** (explicitly prevents scope creep during build).

For a small single-session task (1 slice), skip Step 4 and hand off cleanly to `forge` (or `recast` for UI) once approved.

## 4. Cut into Tracer-Bullet Vertical Slices

For multi-step features or risky migrations, slice the spec into small end-to-end tasks sized to **one fresh context window** each:

- **Vertical, not horizontal:** each slice traverses all needed layers to deliver one testable behavior (avoid "slice 1: all DB tables, slice 2: all APIs, slice 3: all UI").
- **Riskiest unknown first:** prove the hardest integration or constraint in slice 1 so surprises surface early.
- **Prefactoring & expand–contract exception:** for wide mechanical renames or breaking schema/API migrations, split into safe green waves (`add new alongside old` → `migrate callers in batches` → `delete old`) so tests stay green after every slice.
- **Explicit blocking edges:** declare `Blocked by:` links so independent slices can run in parallel cleanly.
- **User prerequisites per slice:** map each item from `/compass`'s **What I need from you** list (if any) to the exact slice(s) that require it so nothing surprises the user mid-build.
- **Keep each slice self-contained:** title, behavioral goal, acceptance checks, edge cases, and pointers to the parent spec/ADRs.

## 5. Stop Point — Approve before publishing

Show the spec summary and slice dependency list (size, order, blocking edges, and any user prerequisites) and ask the user to confirm, merge, or split any slice **before** creating tracker issues or files.

Once approved:
- Publish to the configured tracker (creating parent spec + child slices and wiring blocking links), or write numbered files under `.scratch/<feature>/spec.md` and `.scratch/<feature>/issues/01-<slug>.md` when working locally.
- Close with a phase-boundary handoff note suggesting a fresh context per slice, and end with the concrete next action naming the first slice (e.g. `Next: run forge on .scratch/<feature>/issues/01-<slug>.md`, or `recast` for a UI slice).
