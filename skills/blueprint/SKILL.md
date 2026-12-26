---
name: blueprint
description: Design code architecture, deep module interfaces, core data shapes, competing design sketches, and throwaway logic prototypes before implementation. Use when new code crosses module boundaries, when a design is expensive to reverse, or when a state/logic question is better answered by running a sketch than debating. (For UI/UX design, use recast.)
---

# Blueprint

Answer in the user's language. Settle the **shape of the data and module boundaries** before writing production logic — for UI/UX design, use **`recast`** instead.

Read [design-patterns.md](./references/design-patterns.md) for the deep-module vocabulary, competing-design rules, and throwaway logic prototype guide.

## 1. Ground in existing boundaries

Inspect `GLOSSARY.md`, `docs/adr/`, existing callers, and the module's current exports (via `xray` or direct reads) before proposing shapes. Design as if the requirement were foundational from day one instead of bolting compatibility layers onto a weak core.

## 2. Shape Before Logic (Data & Deep Modules)

1. **Name the core data shape first:** model exclusive states as one tagged union/enum instead of overlapping booleans; make illegal states unrepresentable; parse external data once at the system boundary and trust internal types inside pure business logic.
2. **Design deep modules:** pack meaningful behavior behind a small, stable interface. Apply the **Deletion Test** — if deleting a proposed module or wrapper makes callers no harder to read, collapse it.
3. **Earn every seam:** create an adapter seam only when **2+ real implementations** exist (for example, production adapter + test fake or two storage backends). A single-implementation interface is speculative indirection.
4. **Minimize reader load:** count hops between question and answer; collapse one-caller pass-through wrappers and shrink mutable shared state (separate writers by key/file before reaching for locks).

## 3. Design-It-Twice (When Lock-In Is High)

Whenever a new module spans multiple callers, introduces shared state, or would be expensive to reverse, do not settle on the first sketch:
1. Produce **2–3 genuinely different designs** under contrasting constraints (for example: smallest possible interface vs. caller-ergonomics-first vs. explicit ports-and-adapters). For major boundaries, spawn fresh subagents in parallel so each explores independently.
2. Compare the sketches side-by-side on interface size, testability at the seam, failure modes, and deletion cost.
3. Give an opinionated recommendation (grafting the strongest ideas coherently under one mental model, not averaging weak compromises).
4. Write a concise interface outline (types, signatures, invariants — no full implementation yet). If implementation later keeps fighting the sketch with workarounds, scrap the sketch and redesign smaller.

## 4. Throwaway Logic Prototype (When Running Beats Debating)

If an open question about state transitions, rules, or edge cases cannot be settled cleanly on paper:
- Build a minimal **throwaway logic prototype** (a single zero-bundler HTML file in plain domain language or a small standalone script) with a **pure, liftable state/reducer module** completely decoupled from DOM/UI glue.
- Keep the validated prototype as a primary source on a throwaway `prototype/<name>` branch (never merged directly into production) and port only the settled decision or pure logic module into real code via `forge`.

## Stop Point

Present the settled data shape, interface outline, rejected alternatives, and any 3-gate ADR candidate, then wait for confirmation. Once confirmed, end with the concrete next step (`Next: /slice` for multi-slice work, or `forge` to implement directly; use `$` on Codex).
