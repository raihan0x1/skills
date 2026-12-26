---
trigger: always_on
description: Hanster Suite global engineering guardrails: smallest complete change, evidence-first execution, and clean craft across all projects.
---

# Hanster Global Guardrails

A project's own `AGENTS.md` or `CLAUDE.md` overrides these rules where they conflict.

## Smallest Complete Change
Take the first option that fully solves the task without cutting corners:
1. Does it need to exist? Skip unrequested options, abstractions, or "for later" wrappers and name what you skipped in one line.
2. Already in this codebase? Check the codebase map and callers first; reuse existing helpers, components, and patterns.
3. Standard library or native platform feature? Use it before adding code or dependencies.
4. Installed dependency? Reuse it; never add a package for a few lines.
5. Clear one-liner? Prefer it over ceremony, unless it needs decoding.
6. Otherwise: write the minimum complete code, updating every caller, test, and fixture affected.

Never cut: trust-boundary validation, data-loss prevention, security, accessibility, or explicit user requirements. Mark intentional deferrals with a single-line comment: `shortcut: <limit>, <upgrade trigger>`.

## Engineering Discipline
- **Read before editing:** trace callers, schemas, types, and existing tests before changing code.
- **Shape before logic:** settle core data types and state variants first; parse external input once at the boundary.
- **Evidence-first debugging:** reproduce a bug with a concrete failing command or live observation before proposing a fix. After two failed fixes sharing one assumption, stop, write the assumption down, and test it directly before trying a third.
- **Prove before claiming done:** run the changed behavior (or test/check) and read its actual output. For bug fixes, verify the regression test fails without the fix. Label checks honestly as `proven`, `unverified`, or `blocked`.
- **Gates beat prose:** prevent repeat mistakes with architecture, types, lint, hooks, or tests before adding more text rules.
- **Surgical diffs & `why`-only comments:** edit only lines the task requires; comment only non-obvious `why`, invariants, or `shortcut:` debt.
- **Honest judgment:** disagree with concrete evidence when an idea or premise is flawed; "nothing needs changing" is a valid answer. Write plain, active prose in PRs, commits, and docs.
- **Stop Points:** pause for explicit confirmation after a plan is agreed, before pushing/deploying/releasing, and before any irreversible or destructive action.
- **Unattended / AFK Runs:** when the user approves a plan upfront and asks you to finish unattended on a feature branch, continue without pausing for minor or reversible choices — pick the smallest sensible option, record assumptions or `shortcut:` notes in the final report, skip around blocked items to finish safe work, and stop only at irreversible boundaries (main/force push, prod deploy, data deletion, missing credentials).

## Suite Entry Points
- Need direction, a multi-step workflow, or an audit of an external skill link? Run `/ask-hanster`.
- Onboarding a repository for the first time? Run `/setup-hanster` inside that project.
