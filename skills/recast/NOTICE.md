# Recast License Scope & Third-Party Notices

## 1. Scope of `skills/recast/LICENSE` (MIT)

The MIT License in [`LICENSE`](./LICENSE) (`Copyright (c) 2026 Raihan (raihan0x1)`) applies **only to original code, scripts, tests, and documentation authored by Raihan for `recast`**, including commercial use, modification, and redistribution:

- Original files authored by Raihan under `skills/recast/`:
  - `SKILL.md` and `references/{audit-and-direction,design-before-code,senior-craft-recipes,stateful-qa-critic,reference-vault}.md` *(original prose and structure only — excluding third-party adapted portions governed by Sections 2–4 below)*
  - `scripts/{slop-scan,dom-audit,vault-sync,visual-gate,example-vault,privacy-gate,preview}.mjs` *(original zero-dependency Node scripts; ambiguous Stitch-derived fallback recipes/direction tables have been held back locally and are excluded)*
- Recast-dedicated test, CI, and constraint artifacts in this repository:
  - `scripts/check-recast.mjs`, `scripts/test-recast-core.mjs`, `scripts/test-recast-flow.mjs`, `.github/workflows/recast.yml`
  - Only the `# Recast pagination` section of `CONSTRAINTS.md` (authored for Recast pagination checks; excluding any general or non-Recast repository constraints)

**Explicitly excluded from `skills/recast/LICENSE`:**
- Repository-level files such as `AGENTS.md` and general non-Recast sections of `README.md`.
- Other skills and unrelated files in `raihan0x1/skills` (including `skills/ask-raihan/`, `scripts/check-drift.mjs`, `scripts/test-ask-raihan.mjs`, and `scripts/test-curation.mjs`), whose license status is unchanged unless separately licensed by the author.
- Third-party adapted portions listed in Sections 2–4 below, which retain their original licenses.
- External third-party skill repositories referenced in documentation or installed separately via a skills CLI.
- Any machine-local BYO Reference Vault (`~/.agents/vaults/recast/`).

---

## 2. Third-Party Adapted Material Under CC-BY-4.0 (Not Re-Licensed as MIT)

### `heydamir/unslop`
- **Creator:** Damir Sokolovsky (`@heydamir`)
- **Original work:** https://github.com/heydamir/unslop (https://heydamir.design/unslop)
- **License:** Creative Commons Attribution 4.0 International (`CC-BY-4.0`) — https://creativecommons.org/licenses/by/4.0/
- **Warranty disclaimer:** Per CC-BY-4.0 Section 5, the licensed material is offered as-is and as-available with no representations or warranties of any kind.
- **Modifications indicated:** Quiet-chrome / one-moment restraint framing, anti-slop signs (e.g. purple gradients, colored glows, hairline surface steps, `animate-pulse`, Wave-2 cream/serif slop tells), and brief framing (`what it does and for whom`) were adapted, condensed, and rewritten for Recast in `SKILL.md` and `references/audit-and-direction.md`.
- **License boundary:** Any expression adapted from `heydamir/unslop` remains licensed under **CC-BY-4.0** (which permits commercial use and adaptation with attribution), is **not** re-licensed under MIT, and implies no endorsement by Damir Sokolovsky.

---

## 3. Third-Party Material Under Apache-2.0 (Full License Included)

A complete copy of the **Apache License, Version 2.0** is bundled for recipients in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt) (canonical URL: https://www.apache.org/licenses/LICENSE-2.0). Any portions adapted from the Apache-2.0 repositories below remain governed by Apache-2.0, which permits commercial use, modification, and redistribution with license copy, copyright/notice retention, and prominent modification notices (marked on each modified file and summarized below):

### `pbakaus/impeccable`
- **Copyright:** `Copyright 2025 Paul Bakaus`
- **Original work:** https://github.com/pbakaus/impeccable
- **License:** Apache-2.0 — full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)
- **Verified overlap & prominent modification notice:** Recast adapts and rewrites the four Visitor Modes (`Operate`, `Persuade`, `Read`, `Experience`), discard-old-look / `anti-reference` framing, blind critique posture, and the closing scope clause (`Not for backend-only or non-UI work.`) in `SKILL.md`, `references/audit-and-direction.md`, and `references/stateful-qa-critic.md`. All modified files carry modification notices pointing here.
- **Upstream `NOTICE.md` audit:** Checked `pbakaus/impeccable/NOTICE.md` on 2026-12-20; its notices apply to `ehmo/platform-design-skills` (`ios.md`/`android.md`), bundled browser-extension OFL fonts (`Albert Sans`, `Alumni Sans`, `JetBrains Mono`), and DuckDuckGo `autoconsent` (MPL-2.0). None of those components are included in Recast.

### `google-labs-code/design.md`
- **Author / Project:** Google Labs *(no separate `NOTICE` file present in upstream repository root as of 2026-12-20)*
- **Original work:** https://github.com/google-labs-code/design.md
- **License:** Apache-2.0 — full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)
- **Scope & prominent modification notice:** Credited for reference-anchored `DESIGN.md` specification discipline (`PHILOSOPHY.md` and `docs/spec.md` inspected on 2026-12-20; Recast's compact `DESIGN.md` template in `references/audit-and-direction.md` is heavily modified and tailored for Recast's 4-phase workflow).

---

## 4. Third-Party Material Under MIT

The following MIT-licensed repositories are credited and/or partially adapted in `skills/recast/`. Where specific CSS snippets, numeric stops, or test strings were positively verified as reused or directly adapted, they are called out explicitly below; for repositories where only representative files were inspected, full copyright and MIT license notices are preserved without claiming exhaustive proof of textual independence.

- **`emilkowalski/skills`** — https://github.com/emilkowalski/skills
  - **Copyright:** `Copyright (c) 2026 Emil Kowalski`
  - **Verified reuse/adaptation:** Custom CSS easing curves (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` — originally noted upstream from Ionic Framework), `clip-path: inset(0 100% 0 0)` mask reveal, `[data-instant]` tooltips, 30% interruption rule, `learn-taste` Taste Capture concept, and Break-It stress-test strings (`Aleksandra Wisniewska-Kowalczyk`, `bartholomew.fitzgerald@northwind-industries-holdings.example.com`) in `references/senior-craft-recipes.md`, `references/audit-and-direction.md`, and `references/stateful-qa-critic.md`.
- **`Dammyjay93/interface-design`** — https://github.com/Dammyjay93/interface-design
  - **Copyright:** `Copyright (c) 2026 Damola Akinleye`
  - **Verified reuse/adaptation:** Three-layer light micro-shadow ring (`0 0 0 1px ... 0.06, 0 1px 2px -1px ... 0.06, 0 2px 4px 0 ... 0.04`) and dark single hairline ring (`0 0 0 1px ... 0.08`) adapted to OKLCH, plus `text-wrap: balance/pretty` and `1px` inset image outline in `references/senior-craft-recipes.md`, and reference-anchored direction workflow.
- **`jakubkrehel/skills`** — https://github.com/jakubkrehel/skills
  - **Copyright:** `Copyright (c) 2026 Jakub Krehel`
  - **Credited areas (representative files inspected):** Fix-Cost Ladder, concentric radii, optical icon geometry, and 44px hit-area guidance (`SKILL.md`, `references/audit-and-direction.md`, `references/senior-craft-recipes.md`).
- **`Trystan-SA/product-engineer-skills`** — https://github.com/Trystan-SA/product-engineer-skills
  - **Copyright:** `Copyright (c) 2026 Trystan Sarrade`
  - **Credited areas (representative files inspected):** User-flow and unhappy-path audit framing (`references/audit-and-direction.md`).
- **`Leonxlnx/taste-skill`** — https://github.com/Leonxlnx/taste-skill
  - **Copyright:** `Copyright (c) 2026 Leonxlnx`
  - **Credited areas (representative files inspected):** Quarter-size macro visual hierarchy inspection (`references/stateful-qa-critic.md`).

### MIT License Permission Notice (Applies to All MIT Works Listed in Section 4)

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

No endorsement by any third-party author or project listed above is implied.

---

## 5. Local BYO Reference Vaults & Held-Back Material (Excluded)

`recast` supports an optional machine-local Bring-Your-Own (BYO) Reference Vault under `~/.agents/vaults/recast/`. Local reference packs (including commercially purchased design kits or personal exports) are **never** included in this repository, are **never** uploaded automatically, and remain governed by their respective vendor/owner terms. Purchasing a design kit for local reference does **not** establish permission to redistribute its contents or derivative recipes in a public repository; any recipes or fallback direction tables informed by such local kits are held back locally and excluded from public releases.
