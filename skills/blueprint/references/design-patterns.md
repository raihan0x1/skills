# Code Design & Prototype Reference

## 1. Deep-Module Vocabulary
- **Module:** any unit with an outside (interface) and an inside (implementation) — function, file, or package.
- **Interface:** everything callers must know to use a module (types, names, invariants, errors).
- **Depth:** leverage — how much complexity a small interface hides (measured by caller simplification, not lines of code).
- **Seam:** a boundary where one implementation plugs into another (`adapter`), also serving as the primary test surface.
- **Locality:** keeping concepts that change together close enough to read without jumping across five files.

## 2. Four-Tier Dependency Rules
1. **In-process pure code:** keep side-effect-free; call directly with zero seams.
2. **Local-substitutable dependencies (SQLite, temp dirs, local HTTP):** use directly behind simple helpers; test with real local instances.
3. **Remote-but-owned services (internal APIs, queues, Postgres):** hide behind a focused typed adapter only when live + fake/test adapters are needed.
4. **External third-party services (payments, auth, LLMs):** wrap at the outermost boundary with typed domain errors so third-party types never leak across internal logic.

## 3. Throwaway Logic Prototype Checklist
- Single self-contained HTML file (zero bundler, opens directly in a browser) when non-technical review helps, or a tiny standalone script for pure CLI/backend state.
- Pure state/transition module kept strictly free of DOM calls so its core logic can be lifted cleanly later.
- Visible state inspector + free-play controls + 2–3 guided edge-case walkthrough buttons.
- Stored on `prototype/<name>` (never merged); link to it from the spec or issue as primary evidence.
