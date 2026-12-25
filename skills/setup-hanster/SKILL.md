---
name: setup-hanster
description: Run once per repository to detect its tech stack and prepare a tailored Project Blueprint (AGENTS.md, CODING_STANDARDS.md, CONSTRAINTS.md, DESIGN.md for UI, tracker notes, and check recommendations) after user approval.
disable-model-invocation: true
---

# Setup Hanster

Answer in the user's language. Run this skill **inside a project repository** to prepare its **Project Blueprint**. It never modifies global laptop config or installs external skills.

## 1. Inspect the repository silently first

Look up repository facts directly before consulting the user. Inspect:

- **Stack & runtime:** `package.json`, `tsconfig.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `supabase/`, `prisma/`, `drizzle.config.*`, SQL migration dirs.
- **UI surface:** frontend routes, pages, components, stylesheets, or HTML entry points (determines whether `DESIGN.md` for `recast` belongs here).
- **Commands & checks:** `scripts` in `package.json`, `Makefile`, `justfile`, CI workflows under `.github/workflows/`, linters/typecheckers/test runners.
- **Tracker & git host:** `git remote -v` (GitHub, GitLab, Gitea) and any existing issue/PR templates.
- **Existing blueprint files:** `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `GLOSSARY-MAP.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md`, `docs/adr/`, `docs/agents/`.

## 2. Propose a tailored Project Blueprint (Stop Point)

Before creating or editing any file, present a concise draft plan showing:

1. **Detected stack & commands** (language, framework, DB, UI yes/no, exact test/lint/typecheck/build commands found).
2. **Exact files to create or update** (include only what fits this repo — never generate empty boilerplate):
   - **`AGENTS.md`** — concise repo map: purpose, stack, verified commands, navigation pointers, and repo-only rules. If `CLAUDE.md` already exists without pointing to `AGENTS.md`, propose adding a one-line `@AGENTS.md` pointer instead of duplicating rules.
   - **`CODING_STANDARDS.md`** — judgement-call standards tailored to the detected stack for code review (keep mechanical rules in lint/typecheck config, not prose).
   - **`CONSTRAINTS.md`** — only if the project has non-negotiable quality gates (coverage, pagination, latency, bundle, security) that agents must not silently weaken.
   - **`DESIGN.md`** — **only** if the repo has a UI surface; seed minimally from real in-repo fonts, tokens, and routes so `recast` has a factual starting anchor.
   - **`docs/agents/tracker.md`** — **only** if the user tracks tickets in GitHub, GitLab, Gitea, Linear, or local `.scratch/` files.
   - **`GLOSSARY.md` & `docs/adr/`** — note that both are created lazily when the first domain term or 3-gate architecture decision is settled (do not write empty stub files).
3. **Missing mechanical guardrails (report only):** if the repo lacks a linter, typechecker, test command, or runnable verification harness, list them in 1–3 concrete lines as recommended follow-ups.

Ask the user to confirm or trim the list (defaulting to the tailored recommendation). **Do not edit any file until confirmed.**

## 3. Write cleanly and verify

Use [blueprint-templates.md](./references/blueprint-templates.md) for compact, non-bloated file shapes:

- Preserve all existing custom sections and user rules when updating `AGENTS.md` or `CLAUDE.md`; merge surgically, never clobber.
- Do not copy global rules from `rules/AGENTS.md` into the project's `AGENTS.md` — keep project files strictly project-specific.
- Run one lightweight check on any verify command you wrote into `AGENTS.md` (or mark it `unverified` if prerequisites are missing) so you never record broken commands.

## 4. Close out

Report:
- Exact files created or updated (with paths),
- Commands verified vs `unverified`,
- One line reminding the user that daily work now starts with `/ask-hanster` (and `recast` for UI work when applicable).
