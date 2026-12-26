---
name: verdict
description: Independent read-only code review combining 6-dimension on-call quality checks, separate Spec compliance, proof-backed blast radius outside the diff, diff-scoped security review, and optional multi-model teardown for risky changes.
---

# Verdict

Answer in the user's language using short, plain sentences and everyday words (explain any technical term on first use). **Read-only:** list findings without editing code.

Read [review-rubric.md](./references/review-rubric.md) for the blast-radius proof ladder, Fowler smell baseline, and multi-model / re-review rules.

## 1. Pin Scope & Form Own Hypotheses First

1. Resolve the exact diff: what the user named (branch, PR, commit range `git diff --merge-base <ref>`, or files), else uncommitted changes, else the last commit. Confirm the diff is non-empty before proceeding.
2. **Anti-anchoring & independent context:** prefer a **fresh, independent reviewer context** (separate subagent or worker) for high-impact changes, releases, or benchmarks so author confirmation bias does not hide obvious defects. Read the spec/ticket (if any) and the raw diff **before** reading the author's PR summary or explanation, and write down 2–4 concrete ways this change could break.
3. **Read connected code outside the diff:** trace callers of every changed signature, return type, or behavior; read callees, related tests, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, and `GLOSSARY.md`.
4. **State assumed load:** infer from the repo (README, deploy/queue config) whether this runs for one local user or many concurrent users/processes, and state that assumption in the report.

## 2. Evaluate Two Separate Axes (Keep Verdicts Unmerged)

### Axis A — Quality, Safety, Blast Radius & Lean (strict priority order)
1. **Bug & Boundary:** wrong output, crash, off-by-one (`limit - 1`, `limit`, `limit + 1`), empty/zero/null/timezone edge case, **cross-panel UI & temporal consistency** (timestamps/timezones, matching counts/metrics across panels or screenshots), or an untouched caller broken by the change.
2. **Risk & Security (diff-scoped):** high-confidence exploitable flaws (injection, auth/tenant bypass, path traversal, leaked secrets, weak crypto/randomness) or data loss (swallowed errors, partial writes without transaction, destructive order).
3. **Scale & Concurrency:** check-then-write races, N+1 per-item queries, unbounded memory/lists, `O(n^2)` on expected input, per-process state that must be shared.
4. **Missing Test:** risky new logic (branch, parser, money, auth, data write, bug fix) with no test that fails when it breaks.
5. **Speed:** real slowdowns on hot paths.
6. **Lean & Maintainability:** dead code, **stale scaffold docs/config** (unpruned template `README.md`, `.env.example`, `docker-compose.yml`), duplicate helper (name the existing path to reuse), stdlib/native alternative, speculative YAGNI layer, mixed-job function, or Fowler smell (advisory — honor `shortcut:` comments unless expected load crosses their named ceiling; skip anything lint/typecheck enforces).

### Axis B — Spec & Scope Compliance (when a spec, issue, or ticket exists)
Quote the exact requirement and report only:
- Missing or partially implemented requirements,
- Behavior contradicting the requirement,
- Unrequested scope creep.

Keep Axis A and Axis B under separate headings — never average or hide one behind the other.

## 3. Evidence Gate Before Reporting

- **Concrete case required:** every finding must show *"this specific input, caller, or sequence leads to this wrong result"*, verified by re-reading the live file. Drop vague worries and style taste.
- **Blast radius:** for changes touching shared interfaces, state **the one fact the change is safe because of** and grade proof honestly (Level 1–5 per [review-rubric.md](./references/review-rubric.md)).
- **High-stakes / multi-model teardown:** when reviewing security-sensitive, auth, billing, migration, or release changes (or when the user asks for an adversarial teardown), dispatch 2+ fresh independent reviewers (across different models when available), verify every raised finding against code or a run, and report a **Dropped** count with brief reasons.

## 4. Output Format

Start with `What this change does:` (2–3 plain sentences + assumed load).

Then report **Axis A** in up to three groups (omit empty groups):
- **Must fix:** bug, security hole, data loss, breaks at expected load.
- **Should fix:** risky code without a test, real slowness, duplication, mixed-job function, unnecessary code.
- **Nice to have:** small speed-ups or cleaner forms.

Then report **Axis B — Spec** (when a spec/ticket applies).

Number findings continuously across all groups (`1.`, `2.`, ...) so the user can say *"fix 1 and 3"*. Every finding contains four concise parts:
- **What this is:** what the code does in plain words (`path:Lstart-Lend`).
- **Problem:** concrete failing input, caller, or attack path.
- **Fix:** smallest working fix (prefer deleting or reusing code).
- **If we skip it:** real user or maintenance impact.

End with:
- `Verdict:` `Ship.` or `Fix <numbers> first.`
- `Lean: -<N> lines possible.` *(only if lean findings exist)*
- `Not checked:` one honest line if something important could not be verified.
- `Next:` `/launch` when `Ship.` (or `forge` / `repro` on the numbered findings when `Fix <numbers> first.`).

If nothing is wrong, state `What this change does:`, then `Looks good. Ship.` plus one line on what you checked. Zero findings is a valid result.
