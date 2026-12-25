---
name: recast
description: "Audit and improve an existing UI, originate a bespoke visual direction from first principles, redesign a product, polish UX and motion, or build an interactive HTML prototype before coding. Use for frontend design, art direction, accessibility, design systems, bespoke data visualization, app flows, and live browser QA."
---

# Recast

Audit -> first-principles direction and interview -> polish plan -> implement once -> live QA.

Work in the user's language. Start from their actual product, medium, and primary task. Originate standalone visual systems from first principles without copying sibling repos or external template packs. Reuse decisions already made. For an explicit audit, prototype, or QA **only** request, honor that boundary and name the deliverable tested. Never report app QA from an audit or prototype.

## Phase 1 — Audit the existing experience

Read [audit and direction](./references/audit-and-direction.md). Inspect the brief, product docs, existing `DESIGN.md`, routes, live callers, shared controls, and actual task flows. **Visually open real in-repo assets** (existing logos, screenshots, artwork, and `.woff2` fonts inside the target project) so you never hallucinate cheap vector substitutes -- while keeping sibling repos opt-in only. Check responsive layout, keyboard, loading, empty, failure, success, and interruption. Keep production files untouched. When the app cannot run, state which findings are source-only.

If the user supplied URLs, `.html` files, or component catalogs as references, render them live in a browser (sanitizing broken export attributes in a temp copy if needed) to inspect actual visuals, typography, and motion -- never read static HTML blind.

From the project root, substitute the installed skill path, UI source root, and a fresh private file in a temporary directory. Keep its path through QA.

```sh
node <skill-dir>/scripts/slop-scan.mjs <ui-root> --before <snapshot> --json
```

This records wiring, never a visual baseline. Preserve handlers, routes, IDs, test hooks, form names, API behavior, permissions, required confirmations, and real product content.

**Show the audit before asking for a direction.** Give prioritized findings, including what's still broken. Connect location and evidence -> user impact -> applicable standard or heuristic -> proposed fix -> observable acceptance check. Keep a checklist with stable IDs, including deferred items and evidence gaps. Separate defects from aesthetic choices. Don't bury a broken core flow under polish.

## Phase 2 — Synthesize direction and plan polish

1. Read [creative synthesis](./references/creative-synthesis.md) and run its **Subtractive Slop Kill Gate** first. Originate at least one **genuinely standalone direction** native to the target medium using one of its three authentic visual paths (Typographic & Hairline Architecture, Live Product / Real-Data Specimen, or Original Art-Directed Visual Asset). Only offer "Sync with existing sibling brand" as an explicit optional choice when relevant -- never copy a sibling repo's artwork or palette unasked. Explain what changes, why it addresses specific findings, what the user gains, and what they give up.
2. **Visual Self-Critique on EVERY Preview:** Before showing **any** visual preview (Phase 2 direction preview, inline visual, banner/OG, or Phase 3 `r01`), render it in a real browser/Chromium, run `slop-scan.mjs` + `page-check.mjs`, and **visually open the rendered PNG/WebP screenshot** to catch and strip generic AI slop (corner radial glows, pill + ALL-CAPS eyebrows, chip strips, nested stat boxes, pulsing static dots, hand-coded `<svg>` heroes outside the [vector-only host exception](./references/creative-synthesis.md#vector-only-hosts), or duplicated inventories). Verify every visual from rendered output rather than source code or file size alone.
3. **Interview one decision at a time.** Read docs and code first. Ask the highest-impact unresolved question, present viable options with pros and cons, give a recommendation tied to evidence, then wait. Let each answer determine the next question. Resolve conflicts and dependencies until direction, scope, and behavior are clear. No fixed question count. Record explicit choices, rejections, and delegated defaults. Never infer approval from silence.
4. **Polish plan.** Use [craft recipes](./references/senior-craft-recipes.md) to map decisions into precise fixes for hierarchy, dark-mode legibility, copy, spacing, controls, states, motion, and accessibility -- each mapped to a shared owner and a test. For landing pages, launches, and product stories, also read [persuade pages](./references/persuade-pages.md) and render its worked example before planning the flow and motion. Show what stays, what changes, and why. No app edits yet.
5. Establish the scope if still unknown. **Polish only** preserves the layout and visual identity. **Redesign** includes the same fixes with an agreed structural or visual change. For redesign, offer exactly two implementation paths unless already chosen.
   - **Design First (Design Before Code)** lets the user try and revise offline interactive HTML in a browser before app changes. Recommend it when the direction needs visual validation. It adds a translation step.
   - **Direct Code** goes straight to real components and state. Recommend it when the direction is settled. Revisions cost more in production code.

## Phase 3 — Implement once

**Design First only.** Follow [design-before-code](./references/design-before-code.md) and its **Full `r01` Ready Gate**. Check the host's validator, its size and element limits, and what the preview pane can load before building. Build an offline interactive revision under `.recast/mockups/` with bundled local `.woff2` fonts, complete in-scope pages (`<= 6` routes), working agreed interactive artifacts, and live choreography. Self-audit with `slop-scan.mjs`, `dom-audit.mjs`, and visually inspected desktop/mobile screenshots in light and dark before opening it via `scripts/preview.mjs`. Repeat feedback -> revise -> reopen until the user explicitly approves that revision for implementation. Keep app code, dependencies, and the project's `DESIGN.md` untouched until then. Approval of a direction alone does not approve a later revision.

**Polish only and Direct Code** skip mockups. For multi-route Direct Code, implement and exercise the highest-impact route as a One-Screen Pilot before applying shared changes everywhere. This is an internal implementation check.

Apply the agreed plan once. Translate approved layouts, tokens, authentic assets, interactions, and motion to real state and components. Keep the chosen anchor as the anti-drift reference for decisions. Preserve unrelated work when updating existing design documentation. Never port placeholder data or prototype event handlers into production.

- Use the fix ladder. 1. Delete clutter/duplication -> 2. Reuse accessible house controls -> 3. Native platform when it fits closed and open -> 4. Adjust the exact value -> 5. Add only what the task needs.
- Discover existing project Select components through shared UI exports and live callers. Prefer an accessible match, with a native fallback when appropriate (no blanket ban, no new dependency). Check the open menu too.
- Change shared primitives first. Run lint and typecheck early. Then cover selected routes, table action alignment, conditional pagination, sorting, race handling, real confirmations, focus, and reduced motion as applicable. Run project lint, typecheck, tests, and build where defined.

## Phase 4 — QA and verdict

Go directly to [stateful QA](./references/stateful-qa-critic.md) after implementation on **every** path. Run the wiring check against the same source root and original snapshot.

```sh
node <skill-dir>/scripts/slop-scan.mjs <ui-root> --kept <snapshot> --json
node <skill-dir>/scripts/page-check.mjs <page.html | http://localhost:PORT/route>
```

`page-check.mjs` runs `dom-audit.mjs` in both themes and adds width, touch, and motion checks. Run it per route and fix until it passes. Where it reports BLOCKED, evaluate `dom-audit.mjs --print` in the host's browser instead.

Review the final rendered UI visually, resolve DOM and open-state reviews, and perform 4-Pillar Validation on live flows, accessibility, responsiveness, and performance. Retest the audit checklist on the running result. A build or clean DOM alone cannot prove that a button works.

Run `node <skill-dir>/scripts/privacy-gate.mjs check-quality --evidence <private-qa.json> --json` with real observations. Report PASS, FAIL, BLOCKED, or UNVERIFIED with evidence, remaining problems, and deferred scope. Fix failures within scope, rerun affected checks and regressions, then report the latest verdict. Only PASS counts as passing. Work is never automatically uploaded or used to retrain models.

*License, modifications & credits: Original code and prose authored for `recast` are MIT-licensed under [`LICENSE`](./LICENSE) (scoped strictly to Recast -- see [`NOTICE.md`](./NOTICE.md); other skills in this repository are not covered by `skills/recast/LICENSE`). This file includes modified/adapted concepts and phrasing from third-party works that retain their original licenses: [heydamir/unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (`@heydamir`, [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), not re-licensed as MIT); [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`Copyright 2025 Paul Bakaus`, Apache-2.0 -- full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)); [google-labs-code/design.md](https://github.com/google-labs-code/design.md) (Apache-2.0); and MIT-licensed repositories [emilkowalski/skills](https://github.com/emilkowalski/skills), [Dammyjay93/interface-design](https://github.com/Dammyjay93/interface-design), [jakubkrehel/skills](https://github.com/jakubkrehel/skills), [Trystan-SA/product-engineer-skills](https://github.com/Trystan-SA/product-engineer-skills), and [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill). Full copyright notices, modification summaries, and license texts are in [`NOTICE.md`](./NOTICE.md).*
