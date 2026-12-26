---
name: xray
description: Read-only code walkthrough, git/PR history investigation, primary-source research, and progressive diagram explanation. Use before editing unfamiliar code, when asking how a subsystem works, why it was built this way, where new code should live, or when an explanation needs plain everyday language.
---

# Xray

Answer in the user's language. This skill is strictly **read-only** — inspect code, history, and primary sources without editing files.

Read `GLOSSARY.md` and `docs/adr/` first if the repository has them, and use the project's established vocabulary consistently.

## Pick the right lens (combine when needed)

### 1. Mechanics ("how does X work?" / "where should Y live?")
1. Trace the actual execution path from entry point to side effect: inputs, core data types, state transitions, persistence/network boundaries, error paths, and live callers.
2. Cite exact `file:line` references for every claim you make.
3. For placement or ownership questions, identify the existing module that owns the concept and show its callers before proposing a new location.

### 2. History ("why is it shaped this way?")
1. Answer **from the record, not by guessing from code alone**: check `git log -S` / `git log -L`, commit messages, `docs/adr/`, linked PR or issue discussions, and comments explaining invariants.
2. Separate three levels explicitly:
   - **Recorded fact:** quote or cite the commit, ADR, or PR author directly.
   - **Inference:** mark clearly as inferred from surrounding code or tests.
   - **Unknown:** state plainly when the historical record does not explain a choice.

### 3. Primary-source research (unfamiliar library, API, or spec)
1. Prefer primary sources over memory: installed package source/types (`node_modules/`, lockfiles, vendor headers), official specifications, and first-party documentation.
2. Cite only URLs, files, or versions actually opened during this session.
3. Do small lookups directly; dispatch a fresh read-only subagent only for wide multi-source sweeps, and verify key citations before presenting them.

### 4. Plain explanation & progressive diagrams ("teach me" / "wait, what?")
1. Match the user's level: lead with what the system does in plain everyday words and one concrete analogy before introducing internal names.
2. **Build diagrams progressively** when explaining systems with 3 or more moving parts: start with the simplest 2-box core flow (`A → B`), then add the next part (`A → B → C`), then add the feedback or failure edge — avoid dumping one crowded reference diagram up front.
3. When the user signals confusion (*"wait, what?"*, *"kurang paham"*), drop jargon immediately, name the missing context explicitly, and re-pitch the exact point in short plain sentences grounded in `GLOSSARY.md`.

## Output bar

- Open with the direct answer in 1–3 sentences.
- Show evidence (`file:line`, commit SHA, or verified primary source) and label any inference or gap honestly.
- End with concrete implications if the user is about to edit this area (callers to update, invariants to preserve, or tests covering it), plus the concrete next step (`/compass`, `repro`, `forge`, or `No edit needed`).
