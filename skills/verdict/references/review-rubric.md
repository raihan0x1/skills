# Review Rubric: Blast Radius, Smells & Multi-Model Teardown

## 1. Five-Rung Blast-Radius Proof Ladder

When a change looks small but touches shared state, interfaces, schemas, or dependencies, look **beyond grep** (re-exports, dynamic keys, DB/wire formats, teardown/timer order, pinned dependencies, 2–3 hops downstream) and label the proof honestly:

1. **Level 1 (Asserted):** claimed from memory without inspecting code — insufficient for `Ship`.
2. **Level 2 (`file:line`):** cited exact definition/caller lines read in this session.
3. **Level 3 (Traced path):** walked callers, data shape, and edge states end-to-end.
4. **Level 4 (Executed check):** ran a real test or minimal script proving the invariant holds.
5. **Level 5 (Live repro):** verified directly inside the running application or staging environment.

## 2. Built-In Code Smell Baseline (Advisory; Repo `CODING_STANDARDS.md` Overrides)

Flag only when concrete readability, testability, or change-cost harm is visible:
- **Long Function / Mixed Jobs** — one function doing unrelated jobs (split by job, never by line count alone).
- **Large Module / Divergent Change** — one module edited for multiple unrelated reasons.
- **Shotgun Surgery** — one conceptual change forcing edits across many scattered files.
- **Feature Envy** — a function manipulating another module's data far more than its own.
- **Data Clumps / Primitive Obsession** — repeated raw parameter groups or unbranded primitives/booleans where one typed domain value belongs.
- **Repeated Switches** — the same variant switch duplicated across files instead of a typed registry/polymorphic boundary.
- **Speculative Generality** — unused options, single-implementation abstractions, or pass-through wrappers failing the deletion test.
- **Swallowed / Silent Errors** — empty catch blocks or fallback defaults hiding real failures.

## 3. Re-Review Anti-Amnesia & Multi-Model Rules

- **Re-reviewing a branch/PR:** assign stable finding IDs (`R1`, `R2`...). On follow-up rounds, re-verify every prior open finding in the actual code (a resolved PR thread alone is not proof) and do not re-litigate items already marked accepted/intended unless new concrete evidence appears.
- **Multi-model teardown:** give each independent reviewer the same diff scope and 1-paragraph goal without the parent's bias. Findings raised independently by 2+ models receive top priority; still verify every finding against live code/execution before keeping it, and print a short `Dropped (N)` summary stating why dismissed items were filtered out.
