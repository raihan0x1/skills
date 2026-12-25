# Hanster Suite License Scope & Third-Party Notices

## 1. Scope of MIT License (Hanster Suite)

Original skills, rules, hooks, stack guides, scripts, tests, and documentation authored by Raihan (`raihan0x1`) for the Hanster Suite (`skills/{ask-hanster,setup-hanster,xray,compass,slice,blueprint,forge,repro,prove,verdict,launch,checkup,evolve}/`, `rules/`, `guides/`, `hooks/`, `scripts/{codebase-map,install,check-suite,test-hanster}.mjs`, `GLOSSARY.md`, and `docs/adr/`) are licensed under the MIT License (`Copyright (c) 2026 Raihan (raihan0x1)`).

`skills/recast/` remains governed by its own scoped [`skills/recast/LICENSE`](../recast/LICENSE) and [`skills/recast/NOTICE.md`](../recast/NOTICE.md).

## 2. Third-Party MIT Works Studied & Synthesized

The Hanster Suite synthesizes engineering practices, patterns, and guardrails from the following MIT-licensed open-source repositories. Original copyrights and MIT permission notices are preserved below:

- **`DietrichGebert/ponytail`** — https://github.com/DietrichGebert/ponytail
  - **License:** MIT (`Copyright (c) Dietrich Gebert`)
  - **Synthesized concepts:** Six-rung "smallest complete change" ladder, `Never cut` boundary, `shortcut: <limit>, <upgrade trigger>` debt convention, zero-dependency regex codebase map concept (`scripts/codebase-map.mjs` inspired by `hooks/ponytail-map.js`), and cross-agent plugin packaging layout.
- **`mattpocock/skills`** — https://github.com/mattpocock/skills
  - **License:** MIT (`Copyright (c) Matt Pocock`)
  - **Synthesized concepts:** User-invoked vs. model-invoked skill boundary and one-way call invariant, five-option phase-boundary context tree (`Continue > Clear > Handoff > Subagent > Compact`), once-per-project setup blueprint (`AGENTS.md`, `GLOSSARY.md`, `CODING_STANDARDS.md`, `docs/adr/`), and `openai.yaml` frontmatter parity check.
- **`cursor/plugins` (`pstack`)** — https://github.com/cursor/plugins/tree/main/pstack
  - **License:** MIT (`Copyright (c) Cursor / Lauren Tan (@poteto)`)
  - **Synthesized concepts:** Safe help-vs-work entry triage (`poteto-help` vs `poteto-mode`), attack-the-premise rule after repeated failed fixes, prove-it-works evidence standard, and anti-sycophancy clause.
- **`EricTechPro/super-board`** — https://github.com/EricTechPro/super-board
  - **License:** MIT (`Copyright (c) Eric Tech`)
  - **Synthesized concepts:** Six-stage SDLC + Anytime suite map layout (`Plan → Design → Build → Test → Deploy → Maintain`) and fail-open deterministic PreToolUse guard hooks (`guard-secrets`, `guard-delete-outside`, `guard-protected-push`).
- **`addyosmani/agent-skills`** — https://github.com/addyosmani/agent-skills
  - **License:** MIT (`Copyright (c) Addy Osmani`)
  - **Synthesized concepts:** Written quality contracts (`CONSTRAINTS.md`) and production rollout/rollback readiness framing.
- **`obra/superpowers`** — https://github.com/obra/superpowers
  - **License:** MIT (`Copyright (c) Jesse Vincent`)
  - **Synthesized concepts:** Fresh-output claim gate (`verification-before-completion`) and enumerating five likely failure/edge inputs during spec planning (`writing-plans`).

### MIT Permission Notice

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
