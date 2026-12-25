# Phase Boundaries

Decide how to handle conversation context **only at a boundary between phases** (for example: planning → building, or building → reviewing). Mid-phase, stay in the session or delegate an isolated read-only lookup to a subagent; compacting mid-phase breaks the thread.

Work top to bottom. The first **yes** wins:

1. **Continue** — Does the next phase need this phase's exact reasoning verbatim, and is there plenty of sharp context window left? Stay put. Continuing is the only move that keeps primary-source reasoning intact with zero loss.
2. **`/clear`** — Is everything from this phase disposable for the next task (for example, moving from one finished ticket to an unrelated ticket)? Clear the window for a clean start. Warning: clearing context you still need loses the *why* irreversibly.
3. **Handoff note** — Are you switching agents (e.g., Claude Code → Antigravity/Codex), changing repositories, passing work to a teammate, or forking a side task mid-phase? Write a short, dated, secret-redacted handoff brief with file pointers (never copy entire diffs or specs).
4. **Fresh subagent** — Is the next step tightly scoped and runnable without back-and-forth (for example, an independent diff review or multi-file audit)? Run it in a fresh subagent window so its bulk stays out of the main thread.
5. **`/compact`** — Relevant context, same agent, same repo, and you still need back-and-forth steering, but the window is getting crowded? Compact with a steering focus naming what the next phase needs kept.

*Adapted from `mattpocock/skills` (`PHASE-BOUNDARIES.md`, MIT).*
