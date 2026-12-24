# Installation options

[← Back to the quick start](../README.md#install) · [Agent commands and paths](../README.md#agent-setup) · [Skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)

## Install one skill

Preview the skills in this repository before you install them.

```bash
npx skills add raihan0x1/skills --list
```

For example, install just Recast for Codex and check the project inventory.

```bash
npx skills add raihan0x1/skills \
  --skill recast -a codex -p
npx skills list
```

- **Skill** — Substitute `ask-raihan` for `recast`, or use `--skill ask-raihan recast` for both.
- **Agent** — Replace `codex` with `antigravity`, `claude-code` or `opencode`. Omit `-a codex` to choose interactively.
- **Scope** — For a global install, replace `-p` with `-g` and check with `npx skills list -g`.

If a listed skill is missing from your agent, check [where the agent looks](../README.md#agent-setup).

## Pin an editable copy

For local edits, use `--copy`. To start at a specific revision, replace `FULL_COMMIT_SHA` with the 40-character ID of the commit you reviewed.

```bash
npx skills add \
  raihan0x1/skills@FULL_COMMIT_SHA \
  --skill recast -a codex -p --copy
```

Keep your edits in version control before updating or replacing the copy.

## Update installed skills

### Review a global pack with Ask Raihan

Use these prompts in Codex. In Claude Code or Antigravity, use `/ask-raihan` instead. For OpenCode, [load the skill](../README.md#agent-setup) and give it the command.

| If you want to… | Send in chat |
| --- | --- |
| See what changed across your tracked packs | `$ask-raihan check` |
| Look for new skills from Matt Pocock | `$ask-raihan check mattpocock/skills` |
| Decide which skills in a pack are worth having | `$ask-raihan sort cursor/plugins` |
| Review changes in the Cursor pack you installed | `$ask-raihan audit cursor/plugins` |
| Compare one proposed update with your copy | `$ask-raihan audit tdd` |
| Apply only that skill's reviewed update | `$ask-raihan update tdd` |
| Review all changes and apply eligible upgrades | `$ask-raihan update` |
| Add one named option after review | `$ask-raihan update --add NAME` |

**Check** needs Git and access to GitHub. It reads the global Skills CLI v3 lock at `~/.agents/.skill-lock.json` and checks each installed pack on the repository's default branch. It runs on demand. For project installs, see [direct CLI updates](#direct-cli-updates).

| Result | Next step |
| --- | --- |
| `changed` | Audit the proposed revision. A change to a supporting file counts too. |
| `new` | The skill was absent from all locked revisions. Review it by name before adding it. |
| `available` | This option already existed at a locked revision. Ask for it by name to include it in an audit. |
| `current` | The installed folder matches upstream. |
| `collision`, `local-change`, `missing` or `unreadable` | Check the name, local edits and upstream path. Ask Raihan leaves these entries alone. |
| `blocked` | Resolve the reported access, scanner or coverage problem and retry. |

**Audit** uses a local [SkillSpector](https://github.com/NVIDIA/skillspector) scan with `--no-llm` and an agent review of each changed or new skill. Incomplete coverage and HIGH or CRITICAL findings block installation. Check and audit leave installed files and preferences unchanged.

**Update** includes the audit. It uses a cached Skills CLI and Git access from a temporary home to stage the reviewed commit. Private repositories may require separate access. Ask Raihan keeps pinned versions and `--copy` installs. It also keeps your current version if the comparison is tied or inconclusive. Adding a skill requires an explicit `--add NAME`. Updates preserve existing links. For a new skill, name any additional agents that need links in your request.

Ask Raihan reports the backup directory under `~/.agents/ask-raihan/` and revisits affected choices after installation. Keep that backup until you have checked the result. See the [maintenance guide](../skills/ask-raihan/references/maintenance.md) for evidence, recovery and scope.

**Already ran setup?** The first time you use this version for a task, Ask Raihan may revisit skills with supporting files such as `tests.md` beside `SKILL.md`. Earlier versions missed changes to those files. Your other saved choices carry over.

### Direct CLI updates

These commands bypass the Ask Raihan review. Review the changes first, then run the command for your install scope. Both commands limit updates to this repository.

**Current project**

```bash
npx skills update -p \
  --source raihan0x1/skills
```

**Global install**

```bash
npx skills update -g \
  --source raihan0x1/skills
```

The CLI's `--discover` option can install additional skills. For a preview, use `npx skills add raihan0x1/skills --list`. Check the result with `npx skills list` or `npx skills list -g`. Ask Raihan revisits affected decisions on your next task. Run setup explicitly to retry pending comparisons.

## Optional packs

Both skills work without these packs. The selections below cover tasks in the [routing examples](../skills/ask-raihan/references/examples.md) and [curated list](../scripts/check-drift.mjs).

Each command targets **all four agents globally**. Keep just the names you want after `--skill`. Review each pack's instructions, dependencies and license before installing. The packs are distributed separately under their own terms.

<details>
<summary><strong>Matt Pocock</strong> · planning, debugging, tests and code review</summary>

[Browse mattpocock/skills](https://github.com/mattpocock/skills)

```bash
npx skills add mattpocock/skills \
  --skill ask-matt code-review \
    codebase-design diagnosing-bugs \
    domain-modeling grill-me \
    grill-with-docs grilling handoff \
    implement implement-spec \
    improve-codebase-architecture \
    pr prototype research retro \
    setup-matt-pocock-skills tdd \
    teach to-questionnaire to-spec \
    to-tickets triage wait-what \
    wayfinder wizard \
    writing-for-agents \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>Cursor</strong> · planning, change impact, benchmarks, TypeScript and prose</summary>

[Cursor's TypeScript skill](https://github.com/cursor/plugins/blob/main/pstack/skills/typescript-best-practices/SKILL.md) asks you to apply [Type System Discipline](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-type-system-discipline/SKILL.md) first. The command includes both. Run `create-verification-skill` only on trusted repositories because it executes repository build and dev commands. Check the terms for the specific [Cursor plugin](https://github.com/cursor/plugins) you plan to use.

```bash
npx skills add cursor/plugins \
  --skill architect arena blast-radius \
    correct create-verification-skill \
    unslop benchmark-checklist \
    principle-type-system-discipline \
    typescript-best-practices \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>Addy Osmani</strong> · constraints, testing assumptions and observability</summary>

[Browse addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)

```bash
npx skills add \
  addyosmani/agent-skills --skill \
    constraint-driven-development \
    doubt-driven-development \
    observability-and-instrumentation \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>Supabase</strong> · Postgres schema, RLS, indexes and query plans</summary>

[Browse supabase/agent-skills](https://github.com/supabase/agent-skills)

```bash
npx skills add supabase/agent-skills \
  --skill supabase-postgres-best-practices \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>Vercel</strong> · React and Next.js performance and component composition</summary>

[Browse vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)

```bash
npx skills add vercel-labs/agent-skills \
  --skill vercel-react-best-practices \
    vercel-composition-patterns \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>Trail of Bits</strong> · security diff reviews, supply chain, property tests and Python</summary>

[Browse trailofbits/skills](https://github.com/trailofbits/skills)

```bash
npx skills add trailofbits/skills \
  --skill differential-review \
    supply-chain-risk-auditor \
    property-based-testing \
    modern-python \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

<details>
<summary><strong>OpenAI</strong> · codebase threat modeling</summary>

[Browse openai/skills](https://github.com/openai/skills)

```bash
npx skills add openai/skills \
  --skill security-threat-model \
  -g -a antigravity claude-code \
        codex opencode --symlink
```

</details>

You can also use [Ponytail](https://github.com/dietrichgebert/ponytail) or Google Chrome’s `modern-web-guidance` plugin if your agent supports them.
