---
name: repro
description: Evidence-first debugging and performance diagnosis. Enforces a fast red reproduction loop before theorizing, attack-the-premise after two failed fixes, root-cause fixes with verified regression tests, and rigorous before/after benchmarking.
---

# Repro

Answer in the user's language. Diagnose from live evidence, not guesses — every fix begins with a failing reproduction and ends with proof that the regression test fails without the fix.

Read `GLOSSARY.md` and `docs/adr/` for the affected subsystem if present. For performance regressions or optimization work, read [benchmark-checklist.md](./references/benchmark-checklist.md).

## Phase 0 — Redact secrets

Replace tokens, API keys, cookies, passwords, and private customer data with `<REDACTED>` before quoting logs, traces, or fixtures.

## Phase 1 — Hard Gate: Build a Tight Red Feedback Loop

Do not propose fixes or guess root causes until **one named, fast command** executes and visibly fails on the exact reported symptom. Pick the highest (fastest, most deterministic) rung that reproduces it:

1. Failing unit or integration test
2. Single `curl` / HTTP request against the running service
3. CLI invocation on a minimal fixture file
4. Headless browser / `ardia` / Playwright script driving the real screen
5. Captured log, trace, or database snapshot replay
6. Throwaway minimal repro script in a temp folder
7. Automated `git bisect run <cmd>` (for regressions between known-good and bad commits)
8. Guided human-in-the-loop repro script (when only the user's live environment triggers it)

**Flaky bugs:** if it fails 1 in 20 runs, first amplify the reproduction rate (tight loop, concurrency stress, fixed seed, or controlled delay) so you can test hypotheses reliably.

## Phase 2 — Minimise

Trim the reproduction input, config, and steps until every remaining element is load-bearing. Skip only when the repro is already minimal (and say why).

## Phase 3 — Hypothesise & Instrument

1. Write **2–4 ranked, falsifiable hypotheses**, each stating what observation would confirm or refute it.
2. Test **one variable at a time**. Prefer a debugger/REPL or direct state inspection; when adding temporary logs, prefix every line with a unique tag like `[DEBUG-a4f2]` so cleanup is mechanical.

## Phase 4 — Attack the Premise (Hard Stop After 2 Failed Fixes)

If **two fixes sharing one assumption** fail the same check, **stop immediately**:
1. Write down the shared assumption in one plain sentence.
2. Design and run one direct observation whose output differs if that assumption is false.
3. Only write fix #3 after the premise itself has been proven or replaced.

## Phase 5 — Root-Cause Fix & Verified Regression Test

1. Trace the symptom back to the **first point** where invalid state entered the system and fix it there. An `if (!x) return` guard is a valid fix only when missing `x` is a legitimate domain state; otherwise it hides the bug.
2. Grep all callers and sibling code paths for the exact same bug class and fix them together.
3. Add a focused regression test at a real seam (if no clean seam exists, flag the missing seam explicitly). **Prove the test catches the bug:** watch it fail without the fix (or verify it failed red in Phase 1) and pass with the fix.

## Phase 6 — Clean Up & Report

1. Re-run the **original un-minimised reproduction** and the project test suite.
2. Grep for `[DEBUG-` and remove every temporary log, script, or scratch artifact.
3. Report: exact reproduction command, winning root cause (1–2 sentences), files changed, callers checked, and verified before/after output (suitable for the commit or PR body).
4. End with the concrete next step: `prove` and `verdict` before shipping (or `/launch` if already verified).
