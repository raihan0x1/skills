---
name: ask-raihan
description: "Choose a skill for a task, compare installed alternatives and remember preferences. Use Ask Raihan for personal setup, checking upstream packs, auditing candidates or explicitly updating selected skills."
disable-model-invocation: true
---

# Ask Raihan

Answer in the user's language. Curate their available skills without assuming every user shares the same collection. This skill stands alone. It has no dependency on a particular author, pack or design workflow.

## Maintain installed skills

Handle these explicit commands first using the [maintenance guide](references/maintenance.md). Accept the host's equivalent invocation, including `/ask-raihan`. Preserve any source or skill scope. Treat ordinary requests like “update my app” as tasks to route.

- `$ask-raihan check` lists upstream changes and new skills in tracked global packs. Leave the collection unchanged.
- `$ask-raihan audit` reviews every candidate in scope for findings, dependencies and overlap. Leave the collection unchanged.
- `$ask-raihan update` includes the audit and applies only eligible improvements. Add a new skill only on an explicit `$ask-raihan update --add NAME`. Refresh affected choices after changes.

## Setup and refresh

- `/ask-raihan setup` or `$ask-raihan setup` in Codex starts [setup](references/setup.md). Read every candidate's actual instructions. Group by the job and required outcome. Benchmark **only direct substitutes** on the same cases. Save defaults, alternatives, reasons and unresolved comparisons locally. Report coverage, important choices by provider, exclusions and gaps. Never install, uninstall or edit the candidates.
- Use automatic setup on first use for a substantive task. From the workspace root, run `node "<skill-dir>/scripts/curate.mjs" routes --agent codex` with the active agent (`codex`, `claude-code`, `antigravity`, `opencode`) and enabled plugin roots as in the setup guide. On `setup-required`, complete setup or incremental refresh before answering the original task. Reuse unchanged decisions. Never use stale picks.
- Check the active runtime's own skills directory, shared skills, enabled plugins and workspace skills. Never inspect other agents' config dirs for extra candidates. The active host's advertised skill list, workspace scope and explicit user constraints decide eligibility. Confirm ambiguous names, manual commands and plugin namespaces before recommending.
- When discovery, persistence or testing is blocked, explain the exact gap. Give only a provisional suggestion from confirmed available skills. Never present an unrun comparison as a win.

## Route a task

1. **Explain clearly when no skill is needed.** Stay **0-tool** for plain questions, simple status checks and 1-line CSS/copy/label tweaks. Reply **No skill needed — ask directly** plus a brief 1-line reason why. Explicit setup always takes precedence.
2. Match the desired result, scope, platform and constraints to the saved job. Use one primary choice. Prefer the applicable repo runbook for repo-specific operations. A wrapper and its underlying skill count as one route. Chain complementary steps only if the job needs them. Read [examples](references/examples.md) only for ambiguous boundaries.
3. **Missing-skill rule:** Never recommend an uninstalled skill as ready to run. Pick a confirmed alternative or explain why no skill fits. Mention a missing skill only if useful as `(not installed — optional)`.
4. Return the command, provider or local scope, `(manual)` or `(auto)`, and why this choice fits. Name the nearest eligible alternative and its trade-off when there is one. Distinguish single provider, compared and provisional. For manual skills use the host's exact command. Respect `disable-model-invocation: true` and `agents/openai.yaml` `policy.allow_implicit_invocation: false` (Codex).
5. **Route only, never execute** the underlying task by default. Setup may inspect candidates, compare on isolated cases and save its own private profile. If explicitly asked to both route and execute, handle direct work or eligible automatic steps, **never** run uninstalled skills and stop before any `(manual)` skill.
6. **Chain Handoff (subsequent turns in same chat):** Only after the user executes a step, name the next step and remaining work in one line. Do not imply that recommending the chain ran it.
