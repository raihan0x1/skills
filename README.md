# ![raihan0x1/skills](./docs/skills.svg)

Two standalone skills for coding agents.

- **[Ask Raihan](#ask-raihan)** helps you choose a skill, spot new releases and decide which updates are worth installing.
- **[Recast](#recast)** finds where users get stuck, helps you redesign or polish the UI, and tests the result.

## Install

With **Node.js 20+**, run these in your project. Choose one or both skills and the agents you use.

```bash
npx skills add raihan0x1/skills -p
npx skills list
```

Check **Project Skills** for `ask-raihan`, `recast`, or both.

<details>
<summary><strong>Install both globally for all four agents</strong></summary>

Codex and OpenCode use the shared directory. The installer links each skill into Antigravity and Claude Code. This command skips confirmation prompts.

```bash
npx skills add raihan0x1/skills \
  --skill ask-raihan recast -g \
  -a antigravity claude-code \
     codex opencode --symlink -y
npx skills list -g
```

</details>

[Agent setup](#agent-setup) · [Install options](./docs/installation.md) · [Updates](./docs/installation.md#update-installed-skills) · [Optional packs](./docs/installation.md#optional-packs)

## Ask Raihan

In **Codex** chat, run `$ask-raihan setup` or start with a task to trigger setup automatically. [Using another agent?](#agent-setup)

```text
$ask-raihan Which skill tests
keyboard navigation on Orders?
```

> **Example pick** · `$recast` from `raihan0x1/skills` · auto
>
> This is the only matching skill installed. It can open the page size menu with the keyboard and check where focus lands after Escape.

**Ask Raihan routes first, then smart-dispatches safe Step 1.** For a “which skill?” question, it recommends a command and waits. When you bring a real task, it shows the short route header (plus the closest alternative and trade-off) and immediately starts a confirmed read-only, diagnostic, review or interactive Step 1 (such as an interview or audit), then stops for confirmation before any file edit or standalone manual command. For a simple label edit, the answer may be “No skill needed.”

<details>
<summary><strong>How setup picks a skill</strong></summary>

The agent reads the skills available in your workspace, including enabled plugins. It tests direct substitutes on the same task with the same success criteria. A skill that loses overall can still be the pick for one kind of task it won. If a fair comparison is blocked, the recommendation stays provisional.

Ask Raihan saves decisions in `~/.agents/ask-raihan/` per agent. Workspaces with extra skills get separate profiles. When your collection changes, it revisits the affected decisions. Setup never installs, edits or removes skills.

[Setup and evidence](./skills/ask-raihan/references/setup.md) · [More examples](./skills/ask-raihan/references/examples.md) · [Skill instructions](./skills/ask-raihan/SKILL.md)

</details>

### Keep your collection current

Run these in chat whenever you want to check the GitHub packs you installed **globally** with the Skills CLI.

| In Codex | What happens |
| --- | --- |
| `$ask-raihan check` | See which installed skills changed and which skills a pack added. |
| `$ask-raihan sort OWNER/REPO` | Decide where each skill in a pack belongs: installed skill, automated check, `AGENTS.md` rule or skipped, with a reason. |
| `$ask-raihan audit` | Inspect the changes, dependencies and overlap with skills you already have. |
| `$ask-raihan update` | Run the audit, apply improvements that win a comparison and refresh affected picks. |

Start with `$ask-raihan check mattpocock/skills` to look at just one pack. **Check, sort and audit leave your collection untouched.** Updates run only on request. A new skill needs its own `$ask-raihan update --add NAME`.

[Examples and requirements](./docs/installation.md#update-installed-skills) · [Project installs](./docs/installation.md#direct-cli-updates) · [How the review works](./skills/ask-raihan/references/maintenance.md)

## Recast

Start with the screen and one action to test. You can stop at the audit.

```text
$recast Audit the Orders page.
In dark mode, test Escape and
Enter in the page size menu.
Report findings only.
```

For this menu, **Escape** should close it, keep the old value and return focus to the control. **Enter** should apply the highlighted value.

Recast shows the evidence and a way to test each fix. If you want changes, it works through the design with you one decision at a time.

| Goal | What to ask for |
| --- | --- |
| [Polish](./skills/recast/references/senior-craft-recipes.md) | “Keep the layout. Fix the spacing and focus ring on the shared menu.” |
| [Design First](./skills/recast/references/design-before-code.md) | “Redesign the orders page. Let me try it in HTML before you edit the app.” |
| Direct Code | “Use the agreed layout in the real orders table. Skip the mockup.” |

**Design First** saves offline interactive HTML in `.recast/mockups/` with bundled local fonts, full in-scope pages, and live motion checked before preview. Try it locally, request revisions and approve the latest version before Recast edits the app.

After implementation, Recast retests live flows, accessibility (including dark-mode text contrast, webfont loading, reveal visibility and keyboard focus), responsive layout and performance. Only `PASS` clears the check. A reproduced defect is `FAIL`, a missing prerequisite is `BLOCKED` and missing evidence is `UNVERIFIED`.

Recast originates visual systems, asymmetric layouts and data-bound centerpieces from first principles — no external reference pack needed. When you supply URLs, HTML files or screenshots, it inspects them live in a browser before synthesizing.

[Audit and direction](./skills/recast/references/audit-and-direction.md) · [Creative synthesis](./skills/recast/references/creative-synthesis.md) · [QA checklist](./skills/recast/references/stateful-qa-critic.md) · [Skill instructions](./skills/recast/SKILL.md)

## Agent setup

| Agent | In chat |
| --- | --- |
| Codex | `$ask-raihan setup` or `$recast` followed by your task |
| Claude Code and Antigravity | `/ask-raihan setup` or `/recast` followed by your task |
| OpenCode | Ask the agent to load `ask-raihan` or `recast` with the `skill` tool, then give it your task. |

<details>
<summary><strong>Missing a skill in one agent?</strong></summary>

Skills **do not auto-sync between agents on their own**. Install or link the whole skill directory for each agent you use. For a global install, check `npx skills list -g`. If an agent is missing from the list, check its skill picker as well.

Ask Raihan checks shared `~/.agents/skills/`, project `.agents/skills/` and the active agent's directories.

- **Codex** — `~/.codex/skills/` or `$CODEX_HOME/skills/`, plus `.codex/skills/` in the project.
- **Claude Code** — `~/.claude/skills/` and `.claude/skills/`.
- **Antigravity** — `~/.gemini/config/skills/`, plus `.agent/skills/`, `_agents/skills/` and `_agent/skills/` in the project.
- **OpenCode** — `~/.config/opencode/skills/` and `.opencode/skills/`, plus the Claude Code paths above.

Invoke Ask Raihan explicitly. Its [skill metadata](./skills/ask-raihan/SKILL.md) and [Codex policy](./skills/ask-raihan/agents/openai.yaml) disable implicit invocation. In `opencode run` v2.6.6, the `skill` tool loaded Ask Raihan while a plain `/ask-raihan` prompt did not expand.

</details>

## Run the checks

From a clone of this repository, use the [CI setup](./.github/workflows/recast.yml) for Playwright and Chromium. The Recast command includes the core tests and [pagination checks](./CONSTRAINTS.md).

```bash
node scripts/check-drift.mjs
node scripts/test-ask-raihan.mjs
node scripts/check-recast.mjs
```

<details>
<summary><strong>Optional local scans with SkillSpector</strong></summary>

```bash
skillspector scan \
  ./skills/ask-raihan --no-llm
skillspector scan \
  ./skills/recast --no-llm
```

</details>

## Licenses

- **Ask Raihan** — Raihan's original `ask-raihan` skill and its test/drift scripts are covered by the [Ask Raihan MIT license](./skills/ask-raihan/LICENSE).
- **Recast** — Raihan's original Recast contributions and the specific tests, CI and documentation listed in [NOTICE.md](./skills/recast/NOTICE.md) are covered by the [Recast MIT license](./skills/recast/LICENSE). Adapted material keeps its original terms; see the [credits and modification notices](./skills/recast/NOTICE.md) for CC BY 4.0, Apache 2.0 and MIT sources, and the [bundled Apache 2.0 license](./skills/recast/LICENSES/Apache-2.0.txt).

Unrelated repository files and external third-party skills referenced in the docs remain outside these scoped licenses under their own terms.
