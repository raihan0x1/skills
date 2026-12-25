# Three-tier split and unique skill naming across four agents

Every capability in the **Suite** belongs to one of three tiers: user-invoked **Orchestrator Skills** (`disable-model-invocation: true` + `allow_implicit_invocation: false`, zero standing context cost), model-invoked **Worker Skills** (deep single-job disciplines), or non-skill **Guardrails** (compact global `AGENTS.md`, per-project **Project Blueprint**, deterministic `codebase-map`, and security hooks). **Orchestrator Skills** may call **Worker Skills** and never call another **Orchestrator Skill**; all 14 skills map onto the six **Lifecycle Stages** (`Plan → Design → Build → Test → Deploy → Maintain`) plus `Anytime` using unique one-word names (`xray`, `compass`, `slice`, `blueprint`, `recast`, `forge`, `repro`, `prove`, `verdict`, `launch`, `checkup`, `evolve`) alongside `ask-hanster` and `setup-hanster`.

## Considered Options

- **All skills model-invoked:** Rejected because exposing 14+ workflow descriptions on every turn inflates per-turn token burn and causes unintended triggers on casual prompts.
- **Uniform `hanster-*` prefix or generic verbs (`/plan`, `/review`, `/debug`):** Generic verbs collide with built-in commands across Claude Code, Codex, Antigravity, and OpenCode; `hanster-*` avoids collisions, while unique one-word names match `recast`'s standalone craft identity and remain collision-free without visual prefix repetition.
- **Standalone micro-skills per engineering principle (pstack's 24 `principle-*` files):** Rejected because short standing principles belong in `rules/AGENTS.md` or automated lint/hooks rather than cluttering the slash menu.

## Consequences

- Every skill directory must keep `SKILL.md` frontmatter and `agents/openai.yaml` invocation policy in sync, enforced automatically by `scripts/check-suite.mjs`.
- Global rules stay compact (`rules/AGENTS.md`) and are paired with thin per-agent plugin manifests (`.claude-plugin/`, `.codex-plugin/`, root `plugin.json`) plus `scripts/install.mjs` for instant local symlink updates across Claude Code, Codex, Antigravity, and OpenCode.
