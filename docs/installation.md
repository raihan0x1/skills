# Installation & Updates

[← Back to README](../README.md#install) · [Suite map](../skills/ask-hanster/references/suite-map.md) · [Glossary](../GLOSSARY.md)

## 1. Install on your own machine (instant symlink updates — macOS, Linux & Windows)

When developing or dogfooding from a local clone of `raihan0x1/hanster`, link all 14 shipped skills across Claude Code, Codex, Antigravity, and OpenCode so edits take effect immediately in every agent. On Windows 10/11, `install.mjs` uses NTFS directory junctions (no Administrator privilege required) with a safe copy fallback for single-file global rules.

```bash
# Preview changes first
node scripts/install.mjs --dry-run

# Link all 14 shipped skills across all 4 agents (leaves 0x1-ai-memory and Tool Skills untouched)
node scripts/install.mjs

# Optional: also wire rules/AGENTS.md and the safety hooks into all 4 agents
node scripts/install.mjs --with-global-rule --with-hooks

# Remove only Hanster links and hook entries
node scripts/install.mjs --uninstall --with-global-rule --with-hooks
```

Filter to specific agents with `--agents claude-code,codex`. If a global rule file already points at `rules/AGENTS.md` (directly, through `~/.agents/AGENTS.md`, or through an `@import` in `~/.claude/CLAUDE.md`), the installer keeps it instead of adding a second copy. Restart OpenCode after the first `--with-hooks` run so it loads the guard plugin. Existing non-symlink files are backed up outside agent scan directories under `~/.hanster-backups/` before replacement.

## 2. Install from GitHub as a native plugin

| Agent | Install command | Update behavior |
|---|---|---|
| **Claude Code** | `/plugin marketplace add raihan0x1/hanster` then `/plugin install hanster-skills@hanster-skills` | Auto-updates when enabled on the marketplace (bump `version` in `.claude-plugin/plugin.json`). |
| **Codex** | `codex plugin marketplace add raihan0x1/hanster` then `codex plugin add hanster-skills@hanster-skills` | Auto-updates at startup (bump `version` in `.codex-plugin/plugin.json`). Run `/hooks` once inside Codex to trust newly added hook scripts. |
| **Antigravity** | `agy plugin install https://github.com/raihan0x1/hanster` | Native plugin bundling `skills/`, `rules/AGENTS.md`, and `hooks.json`. Re-run install to pull updates from GitHub (or use local symlink above). |
| **OpenCode** | `npx skills add raihan0x1/hanster -g -a opencode --symlink -y` | Update with `npx skills update -g --source raihan0x1/hanster` (or use local symlink above). Installs skills only: the guards need the local install with `--with-hooks`. |

## 3. Guard Hook Behavior (`ask` vs `deny`)

| Guard | Claude Code | Codex | Antigravity | OpenCode |
|---|---|---|---|---|
| `guard-secrets.mjs` (dotenv, keys, agent login files) and catastrophic deletes (`rm -rf /`, `~`, workspace root) | `deny` | `deny` | `deny` | `deny` |
| `guard-delete-outside.mjs` (other paths outside the workspace) | `ask` | `deny` | `deny` | `deny` |
| `guard-protected-push.mjs` (`main`, `master`, `--force`, `--mirror`, `--all`) | `ask` | `deny` | `deny` | `deny` |
| `session-context.mjs` (codebase map at session start) | Yes | Yes | Yes | No |

- **Why only Claude Code asks:** Codex does not support `PreToolUse: ask`, OpenCode plugins can only block, and Antigravity auto-approves `force_ask` when started with `--dangerously-skip-permissions`. On those agents, run the blocked command yourself.
- **Zero interruptions** for feature-branch pushes and routine deletes inside the workspace.
- **Limits:** the guards read command text to catch mistakes. They are not a sandbox: a script file that pushes or deletes is not inspected, nor is code run through an agent's own code tool (such as `node_repl` in Codex), and a hook that crashes lets the command through.
- **Check it for real:** `node scripts/probe-live-guards.mjs` asks every installed agent to break each guard in a throwaway repo and reports what got through. It needs logged-in CLIs and uses a little quota.
- **Unattended / AFK runs:** settle the plan first (Stop Point 1), work on a feature branch, and tell the agent to run unattended — hooks stay silent for all safe feature-branch work and only gate irreversible boundaries.

## 4. Set up each repository

Installing the Suite on your machine makes the skills available everywhere. Inside any code repository, run `/setup-hanster` (or `$setup-hanster` in Codex) to audit and clean any legacy third-party agent clutter (backing it up under `~/.hanster-backups/setup-hanster/`), detect the stack, and create or upgrade the tailored **Project Blueprint** (`AGENTS.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md` for UI repos, and optional `docs/agents/tracker.md`) after you approve the checklist.

You do not have to run `/setup-hanster` before using `/ask-hanster` — daily workflows work immediately even in unconfigured repos.
