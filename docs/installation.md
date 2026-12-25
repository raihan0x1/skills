# Installation & Updates

[← Back to README](../README.md#install) · [Suite map](../skills/ask-hanster/references/suite-map.md) · [Glossary](../GLOSSARY.md)

## 1. Install on your own machine (instant symlink updates)

When developing or dogfooding from a local clone of `raihan0x1/hanster`, symlink all shipped skills across Claude Code, Codex, Antigravity, and OpenCode so edits take effect immediately in every agent:

```bash
# Preview changes first
node scripts/install.mjs --dry-run

# Link all shipped skills across all 4 agents (leaves 0x1-ai-memory and Tool Skills untouched)
node scripts/install.mjs

# Optional: also symlink rules/AGENTS.md as the global standing rule (backs up existing non-symlink files first)
node scripts/install.mjs --with-global-rule

# Remove only symlinks pointing into this repository
node scripts/install.mjs --uninstall
```

Filter to specific agents with `--agents claude-code,codex`.

## 2. Install from GitHub as a native plugin

| Agent | Install command | Update behavior |
|---|---|---|
| **Claude Code** | `/plugin marketplace add raihan0x1/hanster` then `/plugin install hanster-skills@hanster-skills` | Auto-updates when enabled on the marketplace (bump `version` in `.claude-plugin/plugin.json`). |
| **Codex** | `codex plugin marketplace add raihan0x1/hanster` then `codex plugin add hanster-skills@hanster-skills` | Auto-updates at startup (bump `version` in `.codex-plugin/plugin.json`). |
| **Antigravity** | `agy plugin install https://github.com/raihan0x1/hanster` | Native plugin bundling `skills/`, `rules/AGENTS.md`, and `hooks.json`. Re-run install to pull updates from GitHub (or use local symlink above). |
| **OpenCode** | `npx skills add raihan0x1/hanster -g -a opencode --symlink -y` | Update with `npx skills update -g --source raihan0x1/hanster` (or use local symlink above). |

## 3. Set up each repository (once per project)

Installing the Suite on your machine makes the skills available everywhere. Inside any code repository, run `/setup-hanster` (or `$setup-hanster` in Codex) once to inspect the stack and create a tailored **Project Blueprint** (`AGENTS.md`, `CODING_STANDARDS.md`, `CONSTRAINTS.md`, `DESIGN.md` for UI repos, and optional `docs/agents/tracker.md`) after you approve the draft.

You do not have to run `/setup-hanster` before using `/ask-hanster` — daily workflows work immediately even in unconfigured repos.
