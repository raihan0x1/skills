---
name: prove
description: Prove changes work on the real running artifact before claiming done, run diff-scoped test-gap and mutation sanity checks, and generate or maintain a project-local verify-<app> harness when a repo lacks scripted live verification.
---

# Prove

Answer in the user's language. "It compiles" is syntax confirmation, not proof that the feature works. Verify against the real artifact and report only what you ran and read.

Read [verify-harness-guide.md](./references/verify-harness-guide.md) when generating or updating a project-local `verify-<app>` skill.

## 1. Hard Claim Gate (Run Before Saying Done)

Before stating that a feature works, a bug is fixed, or checks pass:
1. Pick the command or live flow that actually exercises the changed behavior end-to-end.
2. Execute it **fresh after the final edit** and read its full output and exit code.
3. Map every requirement or acceptance criterion to concrete observed output (stdout, exit code, stored record, HTTP response, or rendered screenshot). Avoid speculative phrases like *"should pass"* or *"looks right"* in place of a fresh run.
4. Label every check with one honest status:
   - **`proven`** — command or live flow ran after the latest edit and passed with observed output.
   - **`failed`** — reproduced a failing check or defect.
   - **`blocked`** — missing credentials, environment, browser, or tool (never count as passed).
   - **`unverified`** — not executed in this turn.

## 2. Real-Artifact Verification Ladder

Choose the lightest proof that genuinely exercises the changed surface:
- **Pure logic / library / CLI:** run the test suite and invoke the real CLI binary/script on realistic inputs; inspect stdout, stderr, exit code, and written files.
- **API / backend / database:** exercise the running local endpoint (`curl` or HTTP script) and verify the persisted state or response payload directly.
- **Web / UI:** open and drive the running screen in a real browser (`ardia` or Playwright), verifying real interaction, console/network errors, and layout; hand full visual/a11y/theme QA to **`recast` Phase 4**.
- **Subagent work:** always inspect the subagent's actual diff and rerun the verification command yourself instead of trusting a subagent summary.

Enforce three live-verification rules whenever driving a running server or browser:
- **Edge-case interactive mutations:** exercise every mutating or destructive UI control on boundary inputs (e.g., single-line vs multi-line text, empty/min/max values), not just built-in happy-path presets.
- **Fail on browser HTTP >= 400:** live browser checks must fail on any unexpected network response with `status >= 400` (such as `404 /favicon.ico` or silent failed API requests), not only uncaught `pageerror` or console exceptions.
- **Single-script server harness:** prefer running live server boot, readiness poll, verification probes, and teardown in one shell invocation using `trap cleanup EXIT` so background servers never leak or die prematurely across separate subshells.

## 3. Diff-Scoped Test-Gap & Mutation Sanity Check

For every non-trivial change in the diff:
1. **Acceptance ledger:** check that every acceptance criterion and risky branch (auth, money, parser, persistence, error path) is covered by at least one observable test.
2. **Boundary witness check:** inspect limits (`0`, empty, `min - 1`, `max + 1`, invalid payload, duplicate/retry, timezone/encoding).
3. **Mutation sanity ("able to fail"):** confirm each new critical or regression test actually fails when the guarded line or condition is inverted or removed, and passes once restored — ensuring the test is not tautological.

## 4. Generate or Maintain a Project Verification Harness (On Demand)

When the repository has no repeatable scripted way to start and verify the real app (or its existing `verify-<app>` feature map drifted from the code):
- Follow [verify-harness-guide.md](./references/verify-harness-guide.md) to create `.agents/skills/verify-<app>/SKILL.md` (with `Launch`, `Doctor`, `Drive`, `Evidence`, `Cleanup`, and a user-POV feature map).
- **Prove the generated harness end-to-end once** before handoff, verifying that saved evidence survives cleanup.
- When maintaining an existing harness, keep findings separated into **doc drift**, **harness gap**, and **product bug** without silently modifying product code.

## Output

Summarize:
- Exact commands/flows executed and observed results (`proven` / `failed` / `blocked` / `unverified`),
- Any test gap or mutation issue caught and fixed,
- Remaining gaps or prerequisites explicitly noted,
- Concrete next step: `verdict` for independent review (or `/launch` if review already passed; `repro` if checks failed).
