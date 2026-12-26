# Project Blueprint Templates

Keep every file short, factual, and tailored to what actually exists in the repository. Delete any section that does not apply.

## 1. `AGENTS.md` (Project Root)

```md
# <Project Name>

<1–2 sentences: what this repo is and who uses it.>

## Commands
- Test: `<exact command>`
- Typecheck / Lint: `<exact command>`
- Build / Run: `<exact command>`

## Map
- `<src/or/app/>` — <what lives here>
- [CODING_STANDARDS.md](CODING_STANDARDS.md) — review standards (judgement calls)
- [CONSTRAINTS.md](CONSTRAINTS.md) — non-negotiable quality gates *(include only if created)*
- [DESIGN.md](DESIGN.md) — UI tokens and visual anchors for `recast` *(UI repos only)*
- [GLOSSARY.md](GLOSSARY.md) — domain vocabulary *(add pointer once created)*

## Repo Rules
- <Only rules unique to this repository that a linter cannot enforce.>
```

If `CLAUDE.md` already exists and duplicates `AGENTS.md`, ask to replace duplicated sections with `@AGENTS.md` so one file stays the source of truth.

## 2. `CODING_STANDARDS.md` (Review-Time Judgement Calls)

Seed only the blocks matching the detected stack. Never duplicate rules already enforced by ESLint, Ruff, TypeScript, or Clippy.

- **TypeScript / React / Next.js:**
  - Parse external API/form/env payloads once at the boundary; avoid `as` casts to silence real type mismatches.
  - Keep state minimal: model exclusive states as one tagged union instead of overlapping booleans.
  - Reuse shared UI primitives and check both closed and open states (keyboard + focus) before adding new controls.
- **Python:**
  - Validate external inputs once at boundaries (Pydantic/dataclasses); keep core logic in pure typed functions.
  - Bound batch/history queries explicitly and avoid per-item DB or network calls inside loops.
  - Prefer `uv`, `ruff`, and `ty`/`mypy` for mechanical checks; keep side effects explicit.
- **Postgres / Supabase:**
  - Every schema migration must state whether it is additive/reversible or destructive; never drop data without an explicit Stop Point.
  - Index foreign keys and filter predicates used by hot paths; verify RLS policies with negative tenant tests where RLS is enabled.
  - Bound list queries (`LIMIT`) and avoid `SELECT *` on wide tables in application paths.
- **Rust:**
  - Encode domain invariants in types/enums; return typed errors (`thiserror`/`anyhow` at boundaries) instead of `.unwrap()` in production paths.
  - Keep `unsafe` blocks isolated with a `// SAFETY:` invariant comment; eliminate shared mutable state before reaching for locks.

## 3. `CONSTRAINTS.md` (Only When Real Gates Exist)

```md
# Project Constraints

Do not add lint/type suppressions, skip tests, weaken assertions, or leave stubs to reach green.

| Constraint | Reason | Enforcement |
|---|---|---|
| <observable threshold or invariant> | <what breaks if lowered> | `<exact command or check>` |
```

## 4. `DESIGN.md` (UI Repos Only — Seed for `recast`)

Record only **verified facts** read from the repository (never invent fonts or colors):

```md
# Design Anchor

- **Product & primary user task:** <observed from routes/docs>
- **Visual surface / stack:** <framework, styling system, theme support>
- **Observed fonts & tokens:** <exact files/CSS variables found in repo>
- **Key routes / controls:** <primary screens and shared controls>
- **Non-negotiables:** <accessibility, contrast, keyboard/focus rules>
```

## 5. `docs/agents/tracker.md` (Optional — Only When Using a Tracker)

```md
# Issue & PR Tracker

- **Tracker:** <GitHub Issues | GitLab | Gitea | Linear | Local `.scratch/`>
- **Repo / Project:** `<owner/repo or URL>`
- **CLI / Tool:** `<gh | glab | orca linear | local markdown>`
- **Ticket rules:** <labels, branch naming, PR merge rule>
```

## Legacy Takeover Mapping

When auditing an existing repository, classify every found artifact cleanly before asking the user:

| Legacy Footprint | Default Action (after user approval) | Hanster Replacement |
|---|---|---|
| `docs/agents/{domain,issue-tracker,triage-labels}.md` + `## Agent skills` block | Backup & remove 3 boilerplate files; strip old block from `AGENTS.md` | Single compact `docs/agents/tracker.md` (if tracker is used) + direct pointer to `GLOSSARY.md` / `docs/adr/` once populated |
| `.impeccable/` directory + `<!-- impeccable:design-map -->` / `design-full.md` pointers | Absorb any unique color/font/rule tokens into `DESIGN.md`, backup & remove `.impeccable/` | Clean `DESIGN.md` anchored for `recast` |
| `skills-lock.json`, project-local third-party `.agents/skills/*` (excluding Hanster-managed `.agents/skills/verify-*/`), `.claude/skills/*` | Backup & remove third-party local skills; preserve `.agents/skills/verify-*/` harnesses created by `prove` | Global Hanster Suite skills + project-local `verify-<app>` harnesses |
| Project `.opencode/opencode.json` loading `@dietrichgebert/ponytail` or old plugins | Backup & strip superseded plugin entries (or remove file if empty) | Global OpenCode config (`0x1-memory`, `rtk`, Hanster) |
| Duplicated `CLAUDE.md` + `AGENTS.md` (not external symlink) | Merge unique project rules into `AGENTS.md`; replace `CLAUDE.md` with `@AGENTS.md` | Single source of truth in `AGENTS.md` |
| Real project knowledge (`CODING_STANDARDS.md`, `GLOSSARY.md`, custom domain docs like `architecture-gotchas.md`, `dsh-theming.md`, `DESIGN.md` rules) | Ask explicitly: **Migrate & keep (default)** or **Rewrite fresh** | Integrated into Hanster Blueprint pointers |
