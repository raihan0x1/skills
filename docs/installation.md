# Installation & Updates

[← Back to README](../README.md#install) · [Suite map](../skills/ask-hanster/references/suite-map.md) · [Glossary](../GLOSSARY.md)

## 1. Install on your own machine (instant symlink updates — macOS, Linux & Windows)

When developing or dogfooding from a local clone of `raihan0x1/hanster`, link all 14 shipped skills across Claude Code, Codex, Antigravity, and OpenCode so edits take effect immediately in every agent. On Windows 10/11, `install.mjs` uses NTFS directory junctions (no Administrator privilege required) with a safe copy fallback for single-file global rules.

```bash
# Preview changes first
node scripts/install.mjs --dry-run

# Link all 14 shipped skills across all 4 agents (leaves 0x1-ai-memory and Tool Skills untouched)
node scripts/install.mjs

# Optional: also wire rules/AGENTS.md and the 4 safety/context hooks into Antigravity, Claude Code, and Codex
node scripts/install.mjs --with-global-rule --with-hooks

# Remove only Hanster links and hook entries
node scripts/install.mjs --uninstall --with-global-rule --with-hooks
```

Filter to specific agents with `--agents claude-code,codex`. Existing non-symlink files are backed up outside agent scan directories under `~/.hanster-backups/` before replacement.

## 2. Install from GitHub as a native plugin

| Agent | Install command | Update behavior |
|---|---|---|
| **Claude Code** | `/plugin marketplace add raihan0x1/hanster` then `/plugin install hanster-skills@hanster-skills` | Auto-updates when enabled on the marketplace (bump `version` in `.claude-plugin/plugin.json`). |
| **Codex** | `codex plugin marketplace add raihan0x1/hanster` then `codex plugin add hanster-skills@hanster-skills` | Auto-updates at startup (bump `version` in `.codex-plugin/plugin.json`). Run `/hooks` once inside Codex to trust newly added hook scripts. |
| **Antigravity** | `agy plugin install https://github.com/raihan0x1/hanster` | Native plugin bundling `skills/`, `rules/AGENTS.md`, and `hooks.json`. Re-run install to pull updates from GitHub (or use local symlink above). |
| **OpenCode** | `npx skills add raihan0x1/hanster -g -a opencode --symlink -y` | Update with `npx skills update -g --source raihan0x1/hanster` (or use local symlink above). |

## 3. Guard Hook Behavior (`ask` vs `deny`)

- **`guard-secrets.mjs`** & catastrophic deletes (`rm -rf /`, `~`, workspace root): **hard `deny`** on every agent (once secrets enter context, they cannot be unread).
- **`guard-delete-outside.mjs`** (non-catastrophic paths outside workspace) & **`guard-protected-push.mjs`** (`main`/`master`/`--force`/`--mirror`): **interactive `ask`** on Claude Code and **`force_ask`** on Antigravity; automatic **`deny`** on Codex CLI (because Codex does not support `PreToolUse: ask` and would otherwise fail open). Feature-branch pushes and routine inside-workspace deletes have zero interruptions.
- **Unattended / AFK runs:** settle the plan first (Stop Point 1), work on a feature branch, and tell the agent to run unattended — hooks stay silent for all safe feature-branch work and only gate irreversible boundaries.

## 4. Set up each repository

Installing the Suite on your machine makes the skills available everywhere. Inside any code repository, run `/setup-hanster` (or `$setup-hanster` in Codex) to audit and clean any legacy third-party agent clutter (backing it up under `~/.hanster-backups/setup-hanster/`), detect the stack, and create or upgrade the tailored **Project Blueprint** (`AGENTS.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md` for UI repos, and optional `docs/agents/tracker.md`) after you approve the checklist.

You do not have to run `/setup-hanster` before using `/ask-hanster` — daily workflows work immediately even in unconfigured repos.
