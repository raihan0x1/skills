---
name: setup-hanster
description: Run per repository to audit and clean legacy third-party agent/skill setups, detect the tech stack, and establish Hanster Suite as the canonical Project Blueprint (AGENTS.md, CODING_STANDARDS.md, CONSTRAINTS.md, DESIGN.md for UI, tracker.md) after user approval.
disable-model-invocation: true
---

# Setup Hanster

Answer in the user's language. Run this skill **inside a project repository** to establish **Hanster Suite as the single canonical Project Blueprint** — including auditing and cleaning up older third-party agent setups when present. It operates strictly on the repository (plus an external backup folder under `~/.hanster-backups/`) and leaves global laptop config untouched.

## 1. Inspect the repository and legacy footprints silently first

Inspect repository facts directly before consulting the user:

- **Stack & runtime:** `package.json`, `tsconfig.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `supabase/`, `prisma/`, `drizzle.config.*`, SQL migration dirs.
- **UI surface:** frontend routes, pages, components, stylesheets, or HTML entry points (determines whether `DESIGN.md` for `recast` belongs here).
- **Commands & checks:** `scripts` in `package.json`, `Makefile`, `justfile`, CI workflows under `.github/workflows/`, linters/typecheckers/test runners.
- **Tracker & git host:** `git remote -v` (GitHub, GitLab, Gitea) and existing issue/PR templates.
- **Existing project docs:** `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md`, `docs/adr/`, and any custom project domain notes under `docs/agents/`. Check whether `AGENTS.md` or `CLAUDE.md` is a symlink to a shared external folder (flag it clearly before proposing changes).
- **Legacy third-party footprints (always check, even when `AGENTS.md` already exists):**
  - Multi-file tracker/domain boilerplate (`docs/agents/{domain,issue-tracker,triage-labels}.md`) and `## Agent skills` blocks referencing `mattpocock`, `grill-with-docs`, `pstack`, `ponytail`, `addyosmani`, or `ask-raihan`.
  - Superseded UI tooling: `.impeccable/` directories, `<!-- impeccable:design-map -->` markers, or `.impeccable/design-full.md` pointers (superseded by Hanster's `recast` + `DESIGN.md`).
  - Project-local third-party skill/plugin clutter: `skills-lock.json`, `.agents/skills/*` (preserve Hanster-managed `.agents/skills/verify-*/` harnesses created by `prove`), `.claude/skills/*`, `.opencode/opencode.json` loading superseded plugins (such as `@dietrichgebert/ponytail`), `.cursorrules`, or `.windsurfrules`.
  - Duplicated `CLAUDE.md` vs `AGENTS.md` (consolidate to `AGENTS.md` as source of truth + a one-line `@AGENTS.md` in `CLAUDE.md`).

## 2. Propose Takeover, Cleanup & Blueprint Plan (Stop Point)

Even when the repo already has `AGENTS.md` or older docs, treat Hanster Suite as the target standard and present one clear, grouped proposal for user approval:

1. **Detected stack, UI & verified commands** (language, framework, DB, UI yes/no, exact test/lint/typecheck/build commands found).
2. **Legacy third-party clutter to clean or replace (default: Remove & replace with Hanster):**
   List every detected legacy file, folder, or section and what Hanster replaces it with (see [blueprint-templates.md](./references/blueprint-templates.md#legacy-takeover-mapping)):
   - `docs/agents/{domain,issue-tracker,triage-labels}.md` + `## Agent skills` → consolidate into one compact `docs/agents/tracker.md` (when a tracker is used).
   - `.impeccable/` & `.impeccable` pointers → absorb any unique tokens/rules into `DESIGN.md` for `recast`, then remove `.impeccable/`.
   - `skills-lock.json`, project-local third-party `.agents/skills/*` (preserving Hanster-managed `.agents/skills/verify-*/` harnesses), legacy `.opencode/` plugins → remove.
   - Note that every removed file/folder will be backed up outside the repo at `~/.hanster-backups/setup-hanster/<repo>/<timestamp>/`.
3. **Existing project knowledge vs fresh rewrite:**
   List genuine project-specific content found (`AGENTS.md` repo rules/commands, `CODING_STANDARDS.md`, `GLOSSARY.md`, `DESIGN.md`, custom domain docs such as `architecture-gotchas.md` or `dsh-theming.md`) and ask explicitly: **Migrate & keep inside the Hanster Blueprint (default), or rewrite fresh from scratch?**
4. **Hanster Blueprint files to create or upgrade:**
   - **`AGENTS.md`** — concise repo map: purpose, stack, verified commands, navigation pointers, and repo-only rules (plus `CLAUDE.md` set to `@AGENTS.md` when Claude Code is used).
   - **`CODING_STANDARDS.md`** — review-time judgement standards tailored to the detected stack.
   - **`CONSTRAINTS.md`** — only when real quality gates exist (coverage, latency, security, pagination, bundle).
   - **`DESIGN.md`** — UI repos only; factual anchor for `recast` with zero `.impeccable` pointers.
   - **`docs/agents/tracker.md`** — only when tracking tickets (GitHub, GitLab, Gitea, Linear, or local `.scratch/`).
   - **`GLOSSARY.md` & `docs/adr/`** — keep if already populated; otherwise note they stay lazy until the first domain term or 3-gate ADR.
5. **Missing mechanical guardrails (report only):** 1–3 concrete lines if linting, typechecking, tests, or a live verify script is absent.

Ask the user to confirm ("all yes", or per-item overrides such as keeping or wiping specific items). Wait for explicit confirmation before modifying or removing any file.

## 3. Backup, clean, write & verify

1. **Back up outside the repo first:** Copy every approved file/folder scheduled for removal to `~/.hanster-backups/setup-hanster/<repo>/<timestamp>/` before deleting (keep `.bak` copies out of the repository).
2. **Clean legacy footprints:** Delete approved legacy files/folders and strip outdated `## Agent skills` or `.impeccable` blocks cleanly.
3. **Write the Hanster Blueprint:** Use [blueprint-templates.md](./references/blueprint-templates.md). Keep approved project-specific commands, domain docs, glossary terms, and design rules intact; omit global prose already living in `rules/AGENTS.md`.
4. **Verify:** Check that every relative link in `AGENTS.md` and `DESIGN.md` resolves to an existing file, and run one lightweight check on recorded commands (or mark `unverified` if prerequisites are missing).

## 4. Close out

Report:
- Backup path and exact legacy files/folders removed,
- Exact Hanster Blueprint files created or upgraded (with paths),
- Commands verified vs `unverified`,
- Concrete next command: `Next: /ask-hanster <task>` for daily work (or `/compass <idea>` for a fresh feature, `recast` for UI work; use `$` on Codex).
