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
- `$ask-raihan sort` gives every skill in a pack one place: installed skill, automated check, always-on rule or skipped, each with a reason. Propose only. Change nothing until the user approves a row.
- `$ask-raihan audit` reviews every candidate in scope for findings, dependencies and overlap. Leave the collection unchanged.
- `$ask-raihan update` includes the audit and applies only eligible improvements. Add a new skill only on an explicit `$ask-raihan update --add NAME`. Refresh affected choices after changes.

## Setup and refresh

- `/ask-raihan setup` or `$ask-raihan setup` in Codex starts [setup](references/setup.md). Read every candidate's actual instructions. Group by the job and required outcome. Benchmark **only direct substitutes** on the same cases. Save defaults, alternatives, reasons and unresolved comparisons locally. Report coverage, important choices by provider, exclusions and gaps. Never install, uninstall or edit the candidates.
- Use automatic setup on first use for a substantive task. From the workspace root, run `node "<skill-dir>/scripts/curate.mjs" routes --agent codex` with the active agent (`codex`, `claude-code`, `antigravity`, `opencode`) and enabled plugin roots as in the setup guide. On `setup-required`, complete setup before answering the original task. On `refresh-needed`, every listed route is still current: answer from it and offer the refresh in one line. When the task belongs to a `pending` job or matches a `pending` skill, complete the [refresh](references/setup.md#save-and-reuse) first.
- Check the active runtime's own skills directory, shared skills, enabled plugins and workspace skills. Never inspect other agents' config dirs for extra candidates. The active host's advertised skill list, workspace scope and explicit user constraints decide eligibility. Confirm ambiguous names, manual commands and plugin namespaces before recommending.
- When discovery, persistence or testing is blocked, explain the exact gap. Give only a provisional suggestion from confirmed available skills. Never present an unrun comparison as a win.

## Route a task

1. **Explain clearly when no skill is needed.** Stay **0-tool** for plain questions, simple status checks and 1-line CSS/copy/label tweaks. Reply **No skill needed — ask directly** plus a brief 1-line reason why. Explicit setup always takes precedence.
2. Match the desired result, scope, platform and constraints to the saved job. Use one primary choice: when the route lists `cases`, take the pick whose `when` fits the task, otherwise the job's default. Prefer the applicable repo runbook for repo-specific operations. A wrapper and its underlying skill count as one route. Chain complementary steps only if the job needs them. Read [examples](references/examples.md) only for ambiguous boundaries.
3. **Missing-skill rule:** Never recommend an uninstalled skill as ready to run. Pick a confirmed alternative or explain why no skill fits. Mention a missing skill only if useful as `(not installed — optional)`.
4. Start with a concise route header: command, provider or local scope, `(manual)` or `(auto)`, basis (`single provider`, `compared` or `provisional`), why it fits and the nearest eligible alternative with its trade-off when one exists. For manual skills use the host's exact command. Respect `disable-model-invocation: true` and `agents/openai.yaml` `policy.allow_implicit_invocation: false` (Codex).
5. **Smart dispatch (auto-start safe Step 1, confirm before edits):**
   - For routing-only questions (e.g. "which skill...?"), stop after the route header.
   - For an actual task or problem, **start Step 1 in the same turn** when it is confirmed installed and **read-only, diagnostic, review or interactive** (for example `grilling` — including as the auto engine behind `/grill-me`, `diagnosing-bugs` reproduction/investigation, `recast` audit, `research`, `ponytail-review`, `ponytail-audit` or `doubt-driven-development`).
   - **Never** run uninstalled skills, and **always stop for confirmation before any file/repo/external write or standalone `(manual)` command** (such as `/implement`, `/to-spec`, `/to-tickets` or code edits). Setup may inspect candidates, compare on isolated cases and save its own private profile.
6. **Chain Handoff (subsequent turns in same chat):** After a dispatched or user-run step finishes, name the next step and remaining chain in one line and wait for confirmation before starting any mutating or standalone `(manual)` step. Never imply a skipped step ran.
