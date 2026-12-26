---
name: launch
description: Prepare and shepherd a branch from PR authoring and review loops through human-step wizards, rollout safety, and rollback plans — pausing at explicit Stop Points before pushing, merging, or deploying.
disable-model-invocation: true
---

# Launch

Answer in the user's language. Turn verified work into a clear, low-risk release with visual evidence, a written rollback path, and zero silent pushes or deploys.

Read [release-templates.md](./references/release-templates.md) for the PR body format, bash wizard library pattern, and rollout/rollback checklist.

## 1. Pre-Launch Gate (Run Before Writing the PR)

1. Confirm `prove` (real-artifact checks) and `verdict` (independent review) have passed on the latest commit; if tests or build are stale or failing, stop and fix first.
2. Check diff hygiene: ensure commits are logical and readable (if commit history is messy, propose a cleanup plan and ask before rewriting commits; verify identical tree hash before/after).
3. Inspect `.github/pull_request_template.md` (if present) and respect repo conventions.

## 2. Write a High-Signal PR Body

Keep prose plain, active, and scannable across three core sections:
1. **Summary:** lead with the smallest visual that makes the change unmistakable (pseudocode, call tree, component tree, shallow file tree, or short Mermaid flow — not a wall of prose).
2. **Evidence:** concrete Before/After proof (live screenshots for UI, real failing → passing test/CLI output, or measured numbers).
3. **Merge Danger:** classify explicitly as a **two-way door** (easy to revert) or **one-way door** (schema drop, external webhook/API contract, data mutation, irreversible side effect) and name the exact **blast radius**.

## 3. Babysit an Open PR (When Requested)

When driving an open PR to merge-ready:
1. Fix blockers in strict order: **merge conflicts → failing CI → review comments**.
2. Keep an explicit **decisions list** of findings judged false-positive or intended (with concrete proof from code/docs) so follow-up review rounds do not re-litigate settled points.
3. Push normal commits (avoid force-push on shared branches so inline comments stay anchored).
4. Answer every open thread plainly (`Fixed in <sha>: ...` or concise reason). Resolve fixed and automated-reviewer threads; leave rejected **human** threads open so the reviewer can reply.
5. Stop after converging cleanly (or after 3 failed CI/review rounds) and report exact status.

## 4. Human-Only Steps (`wizard` Mode)

When a release requires steps only a human can perform (setting secrets in a dashboard, OAuth consoles, DNS/infra provisioning, one-off production cutover):
- Generate a self-contained, idempotent interactive bash script (`0600` `.env` upsert, hidden secret prompts, cross-platform URL opening, `gh secret` support where applicable, pre-parsed `run_wizard` wrapper).
- Verify it statically (`bash -n` and `shellcheck` if installed), hand it to the user, and let the user run it directly.

## 5. Production Rollout & Rollback Plan (Before Deploy)

For any release affecting live users, databases, or production config, present a concise checklist before proceeding:
- **Migration safety:** additive/expand–contract vs destructive (destructive changes require backup + explicit hold).
- **Rollback steps:** exact command, commit, feature flag, or migration revert that restores the prior working state.
- **Post-release verification:** exact live health check, error log/metric, or smoke test to watch right after deploy.

## Stop Point (Non-Negotiable)

Always pause and obtain explicit user approval before:
- Pushing to a remote or protected branch,
- Merging a PR, publishing a package, or deploying to production,
- Running any irreversible migration or customer-facing cutover.

When pausing, state in one plain sentence what will run once approved. After the release completes, end with the concrete next step (`Next: forge` on the next slice, `/checkup`, or `/evolve` if recurring friction surfaced; use `$` on Codex).
