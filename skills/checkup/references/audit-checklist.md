# Whole-Repo Audit Checklist

## 1. Six Dimensions (Priority Order)
1. **Bug:** wrong result, crash, missed boundary (`0`, empty, last item, rounding, timezone), caller/callee contract mismatch, same rule implemented differently in two places.
2. **Risk:** security vulnerabilities (injection, auth/tenant bypass, weak randomness, hardcoded secrets, unvalidated user input, unsafe redirects/downloads) or data loss (swallowed errors, non-atomic writes, missing transaction).
3. **Scale:** check-then-write races, duplicate work across workers, unbounded lists/caches, N+1 queries inside loops, `O(n^2)` on expected input size, per-process state that breaks across instances.
4. **Missing test:** risky paths (branches, parsers, money, auth, data writes) without a test that fails when broken.
5. **Speed:** measurable or clear hot-path slowdowns.
6. **Lean:** dead code/flags, duplicate helpers (name the copy to keep), stdlib/native replacements, unused single-impl wrappers, near-copies to merge, or multi-job functions to split by job (never by arbitrary line count).

## 2. Shortcut Debt Row Format
```text
<file>:<line> — <what was simplified>. ceiling: <limit>. upgrade: <trigger or no-trigger>.
```
End with `<N> markers, <M> with no trigger.` (or `No shortcut debt. Clean ledger.`).

## 3. Verified Production / Issue Intake Verdicts
Before turning any incoming alert, user report, or issue into a planned task, classify it from real code:
- **`confirmed`** — reproducible or clearly present on current `HEAD`; ready for **Plan** (`/compass`) or **Build** (`repro`).
- **`already-fixed`** — fixed in a newer commit/PR (cite SHA/PR).
- **`duplicate`** — same root cause as an existing open issue/finding.
- **`noise`** — missing repro evidence, needs info, or outside repo scope.
