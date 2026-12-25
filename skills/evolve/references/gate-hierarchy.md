# Enforcement Gate Hierarchy & Prose Hygiene

## 1. Mechanical vs. Judgement Split
- **Mechanical rules** (forbidden imports, unused vars, missing `await`, secret literals, formatting, frontmatter parity) → **Deterministic check** (tsconfig, ESLint, Ruff, Clippy, CI script, or guard hook). Delete the prose rule once the check runs in CI.
- **Judgement calls** (module boundaries, naming clarity, error-handling ergonomics, acceptable shortcuts) → **`CODING_STANDARDS.md`**, read by `verdict` during review when context pressure is low.
- **Navigation pointers only** → **`AGENTS.md`** (project map, verified commands, pointers to `GLOSSARY.md`, `CONSTRAINTS.md`, `DESIGN.md`, `docs/adr/`).

## 2. Writing Tight Agent Instructions
1. **Single source of truth:** never copy the same rule into `AGENTS.md`, `CLAUDE.md`, and three skills; keep one canonical home and point to it.
2. **Environment as truth, docs as cache:** do not document facts a quick command or code read yields directly; document only non-obvious invariants, expensive lookups, or unwritten decisions.
3. **Positive plain prose:** state what to do and the observable done condition instead of long lists of negative prohibitions.
4. **Proved checks:** a new lint rule, hook, or test earns its place only after you verify it actually fails against the historical mistake it was written to stop.

## 3. Rule-to-Enforcer Table Pattern (Optional for Repos)
Keep a compact 2-column table in `AGENTS.md` pairing each critical project rule with its automated enforcement command. Once a rule becomes structurally impossible by architecture or compiler types, delete its row.
