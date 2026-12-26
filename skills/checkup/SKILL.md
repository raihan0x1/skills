---
name: checkup
description: 'Read-only whole-repo health audit answering "what is wrong with this repo?": 6-dimension bug/security/scale/lean audit, shortcut debt ledger, churn-scoped architecture deepening report, and observability/issue intake feeding back to Plan.'
disable-model-invocation: true
---

# Checkup

Answer in the user's language using short, plain sentences and concrete cases. **Strictly read-only:** inspect and report without modifying code.

Read [audit-checklist.md](./references/audit-checklist.md) for the full 6-dimension rubric, `shortcut:` ledger format, and observability/intake verification steps.

## 1. Map the Repository First

1. Audit what the user names (a folder, package, or the whole repo; default to the whole repo).
2. Read the README, build/deploy config, dependency manifest, entry points (main, routes, handlers, jobs, CLI commands), tests, and `GLOSSARY.md` / `CONSTRAINTS.md` / `docs/adr/` if present.
3. State the **assumed load** (single-user CLI vs multi-user concurrent service) explicitly at the top of the report.
4. Trace critical paths end-to-end (user input, auth, money, data writes, background jobs, shared state). On large repos, go deep where failure costs the most and explicitly list what you did **not** read.

## 2. Run Four Focused Health Scans (Pick Relevant Ones)

### A. 6-Dimension Code Quality & Risk Audit
Inspect in strict priority order: **1. Bug & Boundary → 2. Risk (Security / Data Loss) → 3. Scale & Concurrency → 4. Missing Test → 5. Speed → 6. Lean (delete / reuse / stdlib / YAGNI / merge / split by job)**.
- Require a **concrete failing case** for every finding (verify callers/usages across tests, fixtures, and dynamic refs before calling code dead).
- Honor intentional `shortcut:` comments unless assumed load already crosses their named ceiling.

### B. Shortcut Debt Ledger (`shortcut:` Scan)
Run `git grep --no-index --exclude-standard -nE '(#|//|/[*]) ?(shortcut|ponytail):'` (ignoring non-deferral prose like "keyboard shortcut").
- List each marker with `<file>:<line>`, ceiling, and upgrade trigger.
- Flag any marker missing an upgrade trigger as **`no-trigger`** (high rot risk).

### C. Churn-Scoped Architecture Deepening Survey
Inspect `git log --oneline -n 40` to locate active churn hotspots (avoid auditing untouched cold code unless asked).
- Surface shallow pass-through wrappers or scattered concepts that pass the **Deletion Test** and could be deepened into cleaner modules (tag each **`Strong`**, **`Worth exploring`**, or **`Speculative`**; skip patterns already justified in `docs/adr/`).

### D. Observability & Verified Production Intake
- Check critical failure paths for blind spots: swallowed errors, missing structured error context, missing health/readiness checks, or unmonitored background failures.
- When the user passes incoming bug reports, GitHub issues, Sentry/PostHog logs, or recurring PR review themes, **verify each candidate against the live codebase** (`confirmed` / `already-fixed` / `duplicate` / `noise`) so only real, verified items enter Plan.

## 3. Plain-Language Report & Loop Back to Plan

1. Open with `What this repo does:` (2–3 sentences) and the **assumed load**.
2. Present ranked findings in up to three groups (**Must fix**, **Should fix**, **Nice to have** — cap at 20 findings, noting how many smaller ones were omitted), numbered continuously so the user can pick *"fix 1 and 4"*. Each finding uses 4 short parts: **What this is / Problem / Fix / If we skip it**.
3. Append concise **Shortcut Debt**, **Architecture Deepening**, and **Observability / Intake** summaries (omit empty sections).
4. End with `Verdict:` (healthy or what to fix first), `Lean:` potential line/dependency savings if applicable, and `Not checked:` naming what was not read or run.
5. If nothing needs changing, say **`Healthy. Nothing to fix.`** and state what was checked. Otherwise end with the concrete next step for the top finding — **Plan** (`/compass <finding>` when decisions are open) or **Build** (`repro` for a concrete bug or slowness; use `$` on Codex) — and let the user pick which numbers to tackle.
