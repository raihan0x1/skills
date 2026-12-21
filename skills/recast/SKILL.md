---
name: recast
description: "Senior UI/UX and Frontend Design-Engineering skill (v8): bold flagship redesigns or craft polish with an optional Design Before Code vanilla HTML blueprint workflow (.recast/mockups/) or fast Direct Code + One-Screen Pilot, working out-of-the-box without a local vault or with an optional BYO Reference Vault + opt-in shipped examples. Use for bold UI redesigns, design-before-code HTML prototyping into production slicing, fixing AI UI slop, elevating vibe-coded apps or dashboards, upgrading interaction feel and motion, auditing UI repos, applying DESIGN.md/visual refs, or managing local design vaults. Not for backend-only or non-UI work."
---

# Recast v8 - Design Before Code, Bold Flagship UI/UX & Senior FE Engineering

Recast transforms flat, dated, or vibe-coded interfaces into **unmistakable flagship products** -- whether or not the user has a local reference vault -- by letting users choose **Design First** (review and revise a live, zero-CDN vanilla HTML/CSS/JS blueprint of their redesigned pages in `.recast/mockups/` before touching app code) or **Direct Code** (edit app code via an iterative **1-screen pilot**), backed by full Senior Frontend Engineering (pagination, pixel-aligned table actions, instant tooltips, accessible confirmations, Undo toasts only where truly reversible, `Cmd+K`, async race guards, form/focus/empty-state logic, tactile motion physics, and 4-pillar + anti-drift verification) while speaking **plain, zero-jargon human language**.

**Core laws:**
1. **Never be timid on a redesign (and commit to 1 primary visual anchor):** On **Full Redesign (A)**, retire the old look and stale `DESIGN.md` as an anti-reference. Commit to **1 primary visual anchor** (fresh principle-based direction, local vault pack, shipped winner, or user reference) -- preserving its signature accent hue and layout identity without blending multiple directions into generic chrome -- while keeping 100% of product truth, confirmation semantics, and wiring (`dropped=0`).
2. **Visual Direction vs. Engineering Brain (Never Drop UX/Safety/FE Logic):** Any direction, screenshot, external reference, or approved Phase 2.5 HTML blueprint supplies **visual and motion direction adapted to the brief ONLY** (hierarchy, layout, typography, OKLCH palette, surface geometry, motion timing) -- never mandatory unrequested features, and never overriding required confirmations (e.g. payments/approvals/irreversible actions) or Phase 3 frontend safeguards. Translate approved tokens and layouts onto real project primitives and live state -- never copy-paste raw HTML (`cdn.tailwindcss.com`, `transition-all`, `hover:scale-`, hardcoded mock data, broken overflows) into app code.
3. **Works Without a Vault & Never Quizzes on Jargon:** Public users without `~/.agents/vaults/recast/` work out-of-the-box using the 5 "Wow" Levers, 10 Golden Rules, Visitor Modes, and OKLCH parity in [`references/audit-and-direction.md`](./references/audit-and-direction.md). Decide icon libraries, CSS architecture, pagination, fixed action slots, tooltips, async guards, and motion tokens internally; ask the user only **3 plain-language questions** about depth, workflow (`Design First` vs `Direct Code`), and visual direction.
4. **Opt-In Local Examples, Zero Auto-Upload:** Great verified ships can be saved locally only with explicit user opt-in (`example-vault.mjs promote --opt-in`) for reuse in future runs. Public contributions are strictly voluntary, offline-exported, human-reviewed for privacy/IP/licensing/quality, benchmarked, and curated into tagged releases -- never automatically uploaded or used to retrain models.

## Hard Guardrails & Budgets

- **Fix-Cost Ladder:** `1. Delete clutter/duplication -> 2. Reuse accessible house controls -> 3. Native platform when it fits closed and open -> 4. Correct exact value -> 5. Add (only when it elevates focal craft or real UX)`.
- **Zero-Filler Ban:** Never fake a redesign with duplicate nav cards, redundant KPI strips, repeated status words (`Operational` x4), 3-card arrow prompt grids, or oversized (`>140px`) decorative hero banners that push primary tables below the fold.
- **Speed & Render Budget:** `polish` (`B`) = `5-8 min`; `redesign` (`A`) / `custom` main screens (`1-4` routes) = `8-14 min`; multi-page redesign (`5+` routes) = `15-25 min` (batch `>6` routes in Phase 2.5 or offer "Main screens first" on Direct Code). `< 40` UI files -> `0` Phase-1 subagents; `>= 40` UI files -> at most `1` read-only scout. **Skip** throwaway multi-option preview cards in Phase 2 before the user picks 1 direction (real interactive mockups run in Phase 2.5 for the chosen direction), and **skip** querying `modern-web-guidance` for patterns already covered in `references/senior-craft-recipes.md`. **Render pass budget:** `1. Before baseline` -> `Blueprint check` (Phase 2.5 HTML pre-check on `Design First`) OR `Pilot check` (Phase 3.2 1 flagship route on `Direct Code`, max 1-2 tight iterations) -> `2. Full After + All-Route DOM Sweep` -> `3. Post-fix verify` (MANDATORY whenever Phase 4 or Critic requests fixes).
- **Wiring & Semantics Preservation:** Never break API contracts, handlers, required confirmations, `href`, `id`, form `name`, or `data-testid` (`slop-scan.mjs <ui-root> --kept` must stay `dropped=0`).

## Progressive Disclosure Pointers

Load each reference ONLY at its phase (never load all upfront):
- **Phase 1 & Phase 2** (Brief capture, Silent Pareto + FE UX audit, 5 "Wow" Levers, no-vault direction framework, Human-First 3-question checkpoint, 10 Golden Rules, Mode Gate, 20 Wave-2 slop tells, `DESIGN.md` template): read [`references/audit-and-direction.md`](./references/audit-and-direction.md).
- **Phase 2.5 Design Before Code** (LOAD ONLY when user picks **Design First** in Phase 2): read [`references/design-before-code.md`](./references/design-before-code.md).
- **Phase 2/4 Local BYO Vault & Example Lifecycle** (Local catalog priority, Section E shipped winner reuse, opt-in `example-vault.mjs promote`, voluntary offline public contribution & governance): read [`references/reference-vault.md`](./references/reference-vault.md) when `~/.agents/vaults/recast/catalog.md` exists, when promoting a shipped design locally, or when exporting a voluntary public contribution.
- **Phase 3** (Motion physics, micro-interactions, Fixed-Slot Table Actions, Conditional Pagination/Sort/SWR, Accessible ConfirmDialog vs reversible Undo Toast, `Cmd+K`, Instant Tooltips, Async Race/Form/3-Way-Empty/Focus-Trap FE Logic, OKLCH parity, 44px/24px hit-slop, zero-CLS, Tailwind v4): read [`references/senior-craft-recipes.md`](./references/senior-craft-recipes.md).
- **Phase 4** (All-route `dom-audit.mjs` probe, open-state picker gate, 4-pillar Flows/A11y/Responsive/Performance validation, 30% interruption, Break-It, same-polarity `visual-gate.mjs`, Anti-Drift Blind Senior Critic, Taste Capture & Opt-In Example Promotion): read [`references/stateful-qa-critic.md`](./references/stateful-qa-critic.md).
- **Scripts** (zero external deps, `<2s`):
  - `node <skill-dir>/scripts/slop-scan.mjs <ui-root> --before|--kept` *(auto-isolated per repo)*
  - `node <skill-dir>/scripts/vault-sync.mjs --recommend <surface> [--polarity <light|dark|both|any>] [--domain <words>] [--no-vault]` *(validates local vault + shipped winners -> falls back transparently to `references/audit-and-direction.md`)*
  - `node <skill-dir>/scripts/dom-audit.mjs --print` *(single-source-of-truth browser DOM/a11y/layout probe)*
  - `node <skill-dir>/scripts/visual-gate.mjs triage|compare --depth <...> --pair <before:after> ...`
  - `node <skill-dir>/scripts/example-vault.mjs check-privacy|check-quality|promote|export-contribution` *(opt-in local saving & offline voluntary PR draft; zero network)*

---

## Phase 1 - Brief Capture & Silent Pareto Baseline (Read-Only, `<90s`)

Read [`references/audit-and-direction.md`](./references/audit-and-direction.md) now.

1. **Capture Internal Design Brief:** Record product purpose, Visitor Mode (`Operate | Persuade | Read | Experience`), surface (`dashboard | landing | portfolio | mobile | system`), domain keywords, target polarity (`light | dark | both | any`), primary routes/pilot candidate, and hard constraints (preserved confirmations, brand/a11y requirements).
2. **Run deterministic Pareto + Frontend UX baseline (`<2s`):**
   ```bash
   node <skill-dir>/scripts/slop-scan.mjs <ui-root> --before
   ```
   Maps **Shared Primitive Owners**, **Wave-1 + Wave-2 Slop**, **Frontend UX bugs**, **motion/a11y lints**, **repo-wide senior gaps**, and saves an auto-isolated per-repo `--before` wiring snapshot.
   Before choosing a picker, discover existing project Select components via shared UI exports and live callers. Prefer an accessible, suitable project Select for Rows, filters and forms; otherwise keep a labeled native `<select>` (no blanket ban, no new dependency) and check its open picker on the target OS.
3. **Audit Primary User Flows & Linter Config inline** (1 scout subagent only if `>= 40` UI files): trace `tokens -> Shell -> Shared Primitives -> Primary Routes` against UX laws, the 14 unhappy states, and the 10 Golden Rules; read `biome.json` / `.eslintrc*` so Phase 3 passes lint first try.
4. **Capture settled Before baseline (Render #1)** when dev server runs locally: Top 1-3 screens at `1440x900` + `390x844` in **BOTH active themes (Light & Dark)** if toggleable, after skeletons settle.
5. **Optional Phase-1 Triage (`~1-2s`, Path A):** Only for non-private captures with explicit opt-in (`--allow-external-upload` or `RECAST_ALLOW_EXTERNAL_VISION=1`) and `RECAST_VISION_API_KEY`/`TYPESAFE_API_KEY` in env, run `node <skill-dir>/scripts/visual-gate.mjs triage <before-shots...> --allow-external-upload`. *(Default Path B: local pixel inspection with zero external upload; NEVER upload private vault or confidential screenshots.)*

*Completion criterion:* Structured Brief, Pareto Leverage Map, linter rules noted, Visitor Mode, and settled Before baseline ready to translate into plain language.

---

## Phase 2 - Domain/Theme Direction Selection & Human-First Checkpoint (3 Questions, ZERO Jargon!)

1. **Resolve Surface-, Polarity- & Domain-Matched Directions (`<2s`):**
   ```bash
   node <skill-dir>/scripts/vault-sync.mjs --recommend <surface> --polarity <light|dark|both|any> --domain "<keywords>"
   ```
   - **Priority order:** `(1) User-supplied reference` -> `(2) Usable local BYO Vault / Section E opt-in shipped winners` (skipping blocklisted, stale, or missing-entrypoint packs) -> `(3) Fresh Principle-Based Directions` (`references/audit-and-direction.md`: 5 "Wow" Levers, 10 Golden Rules, Visitor Modes, and OKLCH parity).
   - **With usable local vault matches:** anchor Options **1 & 2** to 2 contrasting local winners (or 1 local + 1 fresh contrasting direction), and keep Option **3** as a fresh non-vault direction.
   - **Without a local vault (or zero usable local matches):** `vault-sync.mjs` reports `no-local-vault` / `no-usable-local-match` (plus any `stale_skipped` entries) and directs Phase 2 to propose 3 contrasting fresh flagship directions grounded in `references/audit-and-direction.md`, respecting any locked surface/polarity from the Brief.
2. **STOP and present a short, crystal-clear Checkpoint (`<25` lines)** in the user's language (zero CSS/library jargon), using `ask_question` when available or plain numbered options otherwise. **Skip the pause ONLY when** the user already gave a `DESIGN.md`/visual reference to apply verbatim or explicitly approved immediate execution (defaulting workflow to **Direct Code** when bypassed unless the user asked for HTML mockups first).
   - **Plain-language baseline summary (3-5 bullets max):** What feels flat, cluttered, or broken in everyday terms.
   - **Ask ONLY 3 non-overlapping human questions:**
     1. **How far should we redesign?**
        - **A - Full Redesign (`recommended` when flat/dated):** Replace the stale look, layout rhythm, typography, and polish while keeping 100% of features, required confirmations, and data safe.
        - **B - Polish & Upgrade Feel (Keep Current Layout):** Keep the current colors and layout structure; fix alignment, tables, tooltips, responsiveness, accessibility, and smoothness.
     2. **How should we work?**
        - **Design First (`recommended` for Full Redesign):** Build interactive HTML/CSS/JS mockups of your pages first so you can click around, test animations, and revise freely before touching app code.
        - **Direct Code (`recommended` for Polish):** Edit the real app code directly (using a 1-screen pilot on Full Redesign).
     3. **If Full Redesign (A), pick 1 visual direction:**
        - **1. [Local Shipped/Vault Winner 1, or Fresh Dark Direction]** *(named concrete benchmark + signature palette/focal move)*
        - **2. [Contrasting Winner 2, or Fresh Light Direction]** *(contrasting polarity/hierarchy)*
        - **3. [Fresh Contrasting Direction]** *(distinct 3rd benchmark world)*
        - **4. Match My Own Reference** *(share a screenshot, URL, or `DESIGN.md` next)*
        *(On Direct Code with >4 routes, add a 1-line scope toggle: main screens first vs all screens.)*
3. **Absorb 1 Primary Visual Anchor & Lock `DESIGN.md` (`~55-75` lines):**
   - If the user picks a **fresh principle-based direction**, apply [`references/audit-and-direction.md`](./references/audit-and-direction.md) (5 "Wow" Levers, 10 Golden Rules, Visitor Mode, OKLCH polarity) BEFORE writing `DESIGN.md`, HTML mockups, or CSS.
   - If the user picks a **local vault / shipped direction** or **custom reference**, read the resolved `DESIGN.md` and 1-2 `screen.png` files BEFORE writing `DESIGN.md`, HTML mockups, or CSS (respecting `[OFF-SURFACE SPEC]` warnings and stripping raw prototype bugs).
   - Adapt the visual anchor cleanly to the brief (never bolting on unrequested features), and on **Option A**, replace any stale `DESIGN.md` at repo root cleanly.

*Completion criterion:* User-selected Depth (`redesign` | `polish` | `custom`), Workflow (`design-first` | `direct-code`), 1 primary visual anchor absorbed, and locked `DESIGN.md` written before any mockup or UI edit.

---

## Phase 2.5 - Design Before Code (Interactive HTML Blueprint -- Design First Path Only)

**Skip Phase 2.5 completely when Workflow is `direct-code`.** When Workflow is **`design-first`**, read [`references/design-before-code.md`](./references/design-before-code.md) now and follow its full layout, batching, pre-check, and revision rules:

1. **Generate `.recast/mockups/`** (excluded via the path from `git rev-parse --git-path info/exclude` when in git) using zero-CDN shared vanilla files and sanitized realistic app copy (`<= 6` pages in 1 pass; `> 6` pages in module batches starting with Batch 1).
2. **Pre-check & Open Revision Loop:** Run `dom-audit.mjs --print` on `.recast/mockups/` (Desktop + Mobile, Light & Dark) to clear overflow/contrast defects before hand-off, open/share `index.html`, then **STOP** and revise freely until the user explicitly approves (**"Approve" / "Gas slicing"**).
3. **Lock Approved Blueprint:** Clear stale `_approved/` shots and save settled screenshots of the approved primary screens in `.recast/mockups/_approved/` for Phase 4's anti-drift check.

*Completion criterion:* `.recast/mockups/` locally excluded (if in git), `dom-audit.mjs` pre-check clean (0 overflow/low-contrast issues), fresh `_approved/` screenshots saved, and explicit user sign-off received before touching app code.

---

## Phase 3 - Shared Primitives, Slicing / One-Screen Pilot & Scale-Out

Read [`references/senior-craft-recipes.md`](./references/senior-craft-recipes.md) now.

1. **Step 3.1 - Delete Clutter & Upgrade Shared Primitive Owners (`~5-8` files -> `100%` of app):**
   - Remove duplicate nav/KPI blocks, fragmented 1-item sidebar groups, repeated row icons, tinted icon tiles, AI cliche icons, placebo controls, and Wave-2 slop pile-ups. On `redesign` (`A`), retire the old palette/chrome/typography decisively.
   - Apply `DESIGN.md` (and on `design-first`, translate `.recast/mockups/tokens.css` + motion rules -- never copy-paste raw HTML) OKLCH Light+Dark parity tokens, explicit `on-stage` high-contrast tokens (`>= 4.5:1` text, `>= 3.0:1` controls), 10 Golden Rules, and motion tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`).
   - Upgrade core primitives with exact recipes where applicable to the app: `Button` (`scale(0.96)`, square `size="icon"`, optical `-2px` icon padding, `inline-grid` zero-CLS states), `Select` (existing accessible project Select or labeled native `<select>` fallback), `Tooltip` (instant `[data-instant]` replacing native `title=`), `ConfirmDialog` (preserved for payments/approvals/irreversible destruction) + `Toast` (Undo only where truly reversible and backend-supported), `TablePagination` (shared footer, auto-hidden when `<= 10` rows fit one page), `CopyButton`, `Tabs` (sliding indicator + zero-CLS weight reserve), `Popover/Dialog` (`@starting-style` + `pointer-events: none` on close + bounded scroll), `Skeleton`, 44px/24px hit-slop incl. header/nav `<a>`, 3-layer OKLCH light shadow / dark hairline ring, `text-wrap: balance/pretty`, `tabular-nums`, double-rAF theme flush, and `Cmd+K` when `Operate >= 4` routes.
   - **Fast Early Lint Gate:** Run repo `lint` + `typecheck` right after Step 3.1.
2. **Step 3.2 - Slicing Approved Blueprint (`design-first`) OR One-Screen Pilot (`direct-code`):**
   - **On `design-first`:** Visual direction, layout, and motion are already user-approved in `.recast/mockups/`. Slice every screen cleanly onto the upgraded Shared Primitives and real app components/hooks/state (zero raw HTML copy-paste, keeping full fidelity to the approved blueprint).
   - **On `direct-code` (Mandatory on `redesign` / multi-route apps; skip on 1-screen `polish`):** Build **1 primary pilot screen** (the highest-impact route from the Brief) completely, applying the **5 "Wow" Levers** while keeping dense dashboard hero stages compact (`<= 140px`). Render locally (`1440x900` + `390x844`, active themes), evaluate `dom-audit.mjs --print`, and refine in **up to 1-2 tight iterations** -- locking token/spacing tweaks back into Shared Primitives BEFORE touching other screens.
3. **Step 3.3 - Scale Out Components & Routes + Hard Static & Build Gate:**
   - Apply the validated primitives and composition language consistently across all remaining routes and components.
   - Enforce **Fixed-Slot Table Action Alignment** (`<= 1px` drift), **Conditional Pagination**, **Column Sorting (`aria-sort`)**, debounced search + clear dissolve, muted null cells, **async race guards (`AbortController`)**, **form validation timing (blur/submit + dirty guard)**, **3-way empty/zero-match/error separation**, **per-row mutation locking**, URL-synced filters, modal focus trap/restoration, and unbreakable flex/grid wrapping (`min-w-0`, `minmax(0, 1fr)`, `shrink-0`).
   - Run `node <skill-dir>/scripts/slop-scan.mjs <ui-root> --kept` -> assert `dropped=0`, `wave2_pileup_files=0`, `conditional-row-action=0`.
   - Run repo `lint`, `typecheck`, and production `build` -> green.

*Completion criterion:* Approved blueprint sliced cleanly (Design First) or One-Screen Pilot validated before scale-out (Direct Code), `--kept` `dropped=0`, Wave-2 pile-up = 0, `lint` + `typecheck` + `build` green.

---

## Phase 4 - 4-Pillar Validation, Visual Gate, Anti-Drift Blind Critic & Opt-In Example Lifecycle

Read [`references/stateful-qa-critic.md`](./references/stateful-qa-critic.md) now.

1. **All-Route Deterministic DOM Sweep (`dom-audit.mjs`) & Open-State Picker Gate:** Evaluate `node <skill-dir>/scripts/dom-audit.mjs --print` on **EVERY reachable route/tab** at `1440x900` + `390x844` (Light & Dark). Resolve every `reviews` item separately from `pass`; open each distinct picker/menu in both themes and sizes, rerun the probe, and verify open-state contrast, keyboard selection, Escape, and focus return (including light app on dark OS). Report any OS popup you cannot inspect as unverified.
2. **4-Pillar Validation (Flows, Accessibility, Responsiveness, Performance):**
   - **Flows & Wiring:** `console.error === 0`, live no-placebo clicks + URL sync across reload/back, 3-way empty/zero-match/error states, preserved confirmations, `--kept dropped=0`.
   - **Accessibility:** WCAG `>= 4.5:1` text / `>= 3.0:1` UI & focus rings in Light+Dark (and `on-stage` inverted cards), keyboard `Tab`/`Arrow`/`Enter`/`Escape` + `:focus-visible`, modal focus trap & trigger restoration, semantic landmarks/labels, `prefers-reduced-motion`, open-state picker parity.
   - **Responsiveness:** `1440x900` + `390x844` + short viewports (`1280x600`, `390x667`), zero horizontal overflow, **30% mid-flight overlay interruption**, **ephemeral Break-It probes** (worst-case long strings + 4x-tall overlay, reload clean after), `>= 40-44px` mobile touch targets, `100dvh`, `16px` mobile inputs.
   - **Performance:** Zero-CLS stability (`aspect-ratio` on media, skeleton height match, `inline-grid` button states, `scrollbar-gutter: stable`), zero `transition: all` / `will-change: all`, stable domain keys + memoized transforms, conditional pagination or virtualization for large lists, lazy-loaded heavy below-the-fold widgets, `<400ms` perceived speed (`keepPreviousData` / intent prefetch).
3. **Settled After Capture (Render #2) + Same-Polarity Visual Gate (`visual-gate.mjs`):** Capture Top 1-3 screens (`1440x900` + `390x844`, Light & Dark) + quarter-size check. Run `visual-gate.mjs compare --depth <redesign|polish|custom>` with **same-polarity pairs** (external API call to `api.typesafe.ai` requires explicit `--allow-external-upload` / `RECAST_ALLOW_EXTERNAL_VISION=1` AND key in env; otherwise runs local Path B native inspection -- NEVER send private vault or confidential captures externally). Rejects `FAIL_DEFECT`, `FAIL_SLOP_OR_FILLER`, and `FAIL_TOO_TIMID`.
4. **Anti-Drift Blind Fresh-Context Senior Critic (Max 1 Subagent, Zero Builder Rationale):** Dispatch on `redesign` (`A`), `custom`, `design-first`, any `FAIL`, or `--deep-critic`. On `design-first`, pass `.recast/mockups/_approved/` screenshots alongside Before + After so the Critic verifies **After vs Before** (no regression) AND **After vs Approved HTML** (anti-drift fidelity). Act on `recapture | rebuild | fix | ship` in **at most 1 batched fix round**. **No DOM-only sign-off:** after any fix round, capture **Render #3** screenshots of every modified screen (desktop + mobile) and verify visually before shipping.
5. **Handoff, Mockup Cleanup, Taste Capture & Opt-In Example Saving:** Summarize visual changes, deletions, and 4-pillar verification proof plainly. Capture user corrections (`Rule + Why`) into `DESIGN.md`. On `design-first`, offer in 1 line to delete `.recast/mockups/` cleanly or keep/archive it locally. Only on a clean `ship` verdict passing all gates, offer in 1 line to save locally via opt-in (`example-vault.mjs promote --opt-in`); never save or upload automatically. Voluntary public contributions follow the offline review/curation/benchmark pipeline in [`references/reference-vault.md`](./references/reference-vault.md).

---

## Enforcement Table (Recurring Mistakes Made Impossible)

| Recurring Mistake Class | Enforcing Mechanism |
|---|---|
| Public users without a local vault getting stalled or weak Phase 2 directions | `vault-sync.mjs --recommend` validates surface/polarity cleanly and falls back transparently to `references/audit-and-direction.md` (5 "Wow" Levers, 10 Golden Rules, Visitor Modes, OKLCH parity) |
| Stale local catalog entries or missing/empty packs offered as ready references | `vault-sync.mjs` verifies on-disk path + usable entrypoints (`DESIGN.md`/screens), skips stale entries transparently, and falls back cleanly |
| Scaling a flawed visual direction across pages before user visual sign-off | `Design First` builds interactive `.recast/mockups/` (`<=6` full, `>6` batched) with `dom-audit.mjs` pre-check & open revision before touching code; `Direct Code` enforces Phase 3.2 **One-Screen Pilot** (1-2 tight iterations) |
| Raw HTML copy-paste, slicing drift from approved mockups, or dirtying git with previews | `.recast/mockups/` is excluded via `git rev-parse --git-path info/exclude`, serves strictly as visual/motion blueprint translated onto real primitives (`--kept dropped=0`), and Phase 4 Blind Critic checks **After vs Approved HTML** for anti-drift |
| Removing required confirmations or faking Undo/optimistic success on payments/irreversible actions | Recipes supply visual direction only; `ConfirmDialog` stays intact for payments, approvals, and irreversible ops; Undo requires true backend reversibility |
| Parallel runs overwriting global `/tmp/recast-before.json` or losing `catalog.md` rows | `slop-scan.mjs` auto-namespaces snapshots per repo hash; `example-vault.mjs promote` uses an atomic single-writer lock, refuses slug collisions, and rolls back only its own artifacts |
| Accidental leaks, auto-uploads, or unverified designs promoted as examples | `example-vault.mjs` enforces opt-in (`--opt-in`), quality-threshold checks, full-draft + metadata heuristic pre-screen, zero network calls, and mandatory human privacy/IP/licensing review before public curation |
| Cross-polarity screenshot pairs, cramped page-size pickers, dark-stage contrast, or clipped nav | `visual-gate.mjs` polarity guard, `dom-audit.mjs --print` (`page-size-spacing`, `page-size-popup-theme`, `page-size-option-contrast`, `low-contrast-control`, `truncated-topbar-control`, `reviews`), and `node scripts/check-recast.mjs` |

---

*License, modifications & credits: Original code and prose authored for `recast` are MIT-licensed under [`LICENSE`](./LICENSE) (scoped strictly to Recast — see [`NOTICE.md`](./NOTICE.md); other skills in this repository are not covered by `skills/recast/LICENSE`). This file includes modified/adapted concepts and phrasing from third-party works that retain their original licenses: [heydamir/unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (`@heydamir`, [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/), not re-licensed as MIT); [pbakaus/impeccable](https://github.com/pbakaus/impeccable) (`Copyright 2025 Paul Bakaus`, Apache-2.0 — full text in [`LICENSES/Apache-2.0.txt`](./LICENSES/Apache-2.0.txt)); [google-labs-code/design.md](https://github.com/google-labs-code/design.md) (Apache-2.0); and MIT-licensed repositories [emilkowalski/skills](https://github.com/emilkowalski/skills), [Dammyjay93/interface-design](https://github.com/Dammyjay93/interface-design), [jakubkrehel/skills](https://github.com/jakubkrehel/skills), [Trystan-SA/product-engineer-skills](https://github.com/Trystan-SA/product-engineer-skills), and [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill). Full copyright notices, modification summaries, and license texts are in [`NOTICE.md`](./NOTICE.md).*
