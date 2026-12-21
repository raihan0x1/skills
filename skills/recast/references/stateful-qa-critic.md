# All-Route Stateful Probes, Objective Defect Gate & Blind Senior Critic

Load at **Phase 4** of `recast`. Static PNGs alone cannot prove senior UI/UX or frontend craft -- they miss 5px shifted table action buttons, unpaginated 100-row dumps, slow native `title=` tooltips, sluggish/jumping overlays, cramped hit boxes, and placebo buttons.

**Render Pass Cap:** Keep captures tight (`1. Before` -> `Blueprint check` on Phase 2.5 `.recast/mockups/` for `Design First` OR `Pilot check` on 1 primary route during Phase 3 for `Direct Code` redesign/multi-route apps, max 1-2 tight iterations -> `2. Full After + All-Route Stateful Probes` -> `3. Post-fix verify` mandatory whenever Phase 4 or Critic requests fixes). Always wait for network data and skeletons to settle first.

---

## 1. All-Route Deterministic DOM Audit (`scripts/dom-audit.mjs`)

**All-Route Sweep Rule:** Never skip half the app's routes/tabs, and **never hand-type the audit JS from memory**. Keep visual PNG captures capped on Top 1-3 screens (fast), AND evaluate the single-source-of-truth probe from `scripts/dom-audit.mjs` across **EVERY reachable route/tab in the app** at Desktop (`1440x900`) and Mobile (`390x844`) in Light & Dark:

```bash
# Print the ready-to-eval browser IIFE (pass to Playwright page.evaluate(), CDP, or `orca eval`):
node <skill-dir>/scripts/dom-audit.mjs --print
```

The probe checks these failure classes:
1. `overflow` (`scrollWidth > innerWidth + 1`)
2. `table-action-drift` (identical row actions drifting `> 1px` on X-axis) + `unpaginated-table` (`>20` rows with no pagination) + **`mini-table-pagination`** (`1 / 1` pagination bar noise on `<= 10`-row tables)
3. `undersized-hit-targets` (`< 24px` desktop / `< 40px` mobile on `button`, `a[href]`, `[role="tab"]`, accounting for `::after` hit-slop, and printing the exact offending element labels & dimensions)
4. **`low-contrast-control`** (WCAG 2.1 ratio `< 3.0:1` on enabled buttons/links walking up to the effective opaque background -- immediately catches dark-on-dark controls inside inverted hero stages)
5. **`truncated-topbar-control`** (`scrollWidth > clientWidth + 2` inside `<header>`/`<nav>` controls, catching clipped `Jump to tool...` labels)
6. `native-title-tooltips` (`button[title]` / `a[title]` without `aria-describedby` / `data-tooltip`)
7. `inconsistent-tab-counts` (`>= 3` tabs mixing counted and uncounted labels)
8. `broken-images` (`naturalWidth === 0`)
9. `page-size-spacing` checks the visible value-to-icon gap (8px minimum) or estimates native clearance using the widest option and a 16px arrow allowance. `page-size-popup-theme` flags a large luminance reversal between trigger and open `aria-controls` popup. `page-size-option-contrast` flags enabled option text below 4.5:1 on measurable surfaces. Inspect deliberate inversions and native estimates on the target platform.

**Open-state gate:** `pass` covers detected issues only. Resolve `reviews` before sign-off. Check every distinct footer and other changed menu in the same theme/viewport matrix within Render 2. Compare across routes. Tab to a visible focus ring, open by pointer and keyboard, inspect hover, active, selected and disabled states, contrast, portal theme, clipping and stacking. Rerun the probe while open. Arrow to another option, Escape without changing the value, reopen and commit with Enter. Check focus return, Tab onward, outside dismissal, actual row count, page reset and URL. Restore state after testing. Record route, theme, viewport and outcome. Native OS menus can be absent from DOM and page captures. Test light and dark app themes against both OS appearances, especially a light app on a dark OS. Check option text against its actual background in each state. Inspect locally or report that check as pending.

---

## 2. 4-Pillar Validation (Flows, Accessibility, Responsiveness & Performance)

Run on the primary routes (Desktop `1440x900` + Mobile `390x844`, Light & Dark):
1. **Flows & Wiring:** `console.error === 0`, zero uncaught exceptions. Click filter/tab/sort/pagination/search controls and confirm real DOM + URL param changes (persisting across reload and Back/Forward), 3-way empty/zero-match/error states, preserved confirmation flows (payments/approvals/irreversible actions stay protected), and `slop-scan.mjs --kept` `dropped=0`.
2. **Accessibility (A11y):** WCAG contrast (`>= 4.5:1` text, `>= 3.0:1` interactive controls/focus rings in Light+Dark and inverted dark stages); `Tab`/`Shift+Tab`/`Arrow`/`Enter`/`Escape` keyboard support with visible `:focus-visible`; modal focus trap & exact trigger focus return; semantic landmarks/labels; open-state picker parity across OS appearances; `prefers-reduced-motion` safety.
3. **Responsiveness, 30% Interruption & Break-It Stress Probes:**
   - **Mid-Flight Interruption (`30%` Reversal Check):** Open primary dropdown/popover/dialog, then close/Escape `~70-100ms` later (~30% into transition). Confirm smooth reversal without jumping to full open, never ignoring clicks, and `pointer-events: none` while closing so background clicks succeed immediately.
   - **Ephemeral Break-It Stress Probes (Reload Clean Immediately After!):**
     - **Worst-case strings:** inject `"Aleksandra Wisniewska-Kowalczyk"` and `"bartholomew.fitzgerald@northwind-industries-holdings.example.com/workspaces/01a28f36"` into 1 heading, 1 table cell, and 1 badge/nav item. Assert `scrollWidth <= innerWidth`, child right edge contained, and trailing actions un-squished.
     - **Short-viewport 4x tall overlay:** open primary modal/drawer at `390x667` and `1280x600`, duplicate body 4x temporarily, assert all 4 edges stay inside viewport, close/submit stays reachable, and inner scroll container scrolls (`scrollTop` advances).
     - **Reload clean** before capturing After screenshots.
4. **Performance & Stability:** Verify zero layout shift (CLS) on button state changes (`inline-grid`), tab weight switches, skeleton-to-content reveals, and media (`aspect-ratio`); zero `transition: all` or `will-change: all`; stable domain ID keys + memoized derived table transforms; conditional pagination or virtualization on large datasets; lazy-loaded heavy below-the-fold libraries; perceived responsiveness `<400ms` (`keepPreviousData` / hover-focus prefetch where supported).

---

## 3. Settled After Capture, Quarter-Size Check & Objective Defect Gate

1. **Capture settled After screenshots (Render #2)** for Top 1-3 primary routes (`1440x900` + `390x844`, Light & Dark) and inspect both **full-size** (optical alignment, action-slot straightness, contrast, null styling) and **quarter-size (~25%)** (1-second focal hierarchy & grouping).
2. **Dual-Path `visual-gate.mjs` (Same-Polarity Pairs Required):**
   - **Path A (explicit opt-in for non-private captures only):** Requires BOTH an API key (`RECAST_VISION_API_KEY`/`TYPESAFE_API_KEY`) AND `--allow-external-upload` (or `RECAST_ALLOW_EXTERNAL_VISION=1`) because it transmits base64 screenshots + filenames to `https://api.typesafe.ai/v1/systemone` (use `--local-only` or omit opt-in for private/vault captures). Always pair **same-polarity screenshots** (`before-*-light.png:after-*-light.png`, `before-*-dark.png:after-*-dark.png`) so the gate judges craft rather than a theme flip (`visual-gate.mjs` exits 2 on mixed `dark:light` pairs unless `--allow-polarity-swap` is explicitly passed for a single-theme app):
     ```bash
     node <skill-dir>/scripts/visual-gate.mjs compare --depth <redesign|polish|custom> --allow-external-upload \
       --pair before-1-light.png:after-1-light.png --pair before-2-dark.png:after-2-dark.png
     ```
     - **`FAIL_DEFECT`** -> Fix clipped/misaligned/low-contrast/regressed elements in 1 batched pass, re-capture (**Render #3 cap**), and re-run.
     - **`FAIL_SLOP_OR_FILLER`** -> **DELETE** Wave-2 slop or duplicate filler widgets in 1 batched pass, re-capture (**Render #3 cap**), and re-run.
     - **`FAIL_TOO_TIMID`** *(on `redesign`/`custom` when majority of screens score `subtle_polish` or `virtually_identical`)* -> You played it too safe! Push the **5 "Wow" Redesign Levers** harder (layout architecture, focal centerpiece contrast, typography scale jump, rich real-data visual hierarchy, bold polarity) WITHOUT bolting on duplicate filler boxes, re-capture (**Render #3 cap**), and re-run.
     - **`PASS_DEFECT_GATE`** -> Visual transformation and defect/anti-slop checks cleared! **Important:** `PASS_DEFECT_GATE` does NOT substitute for the all-route DOM audit above or the blind Critic below when depth is `redesign` or `custom`.
   - **Path B (`mode: "native"`):** Inspect Before vs After pixels across all 5 axes (`Flagship "Wow" Transformation vs Direction -> Task/Flow & Pagination Truth -> States & Contrast -> Fixed-Slot Table Alignment & Icons -> Stateful Feel`).

---

## 4. Blind Fresh-Context Senior Critic (Zero Self-Grading Bias)

Dispatch **at most 1** fresh read-only Critic subagent when:
- Depth is **`redesign`** (`A`) or **`custom`** (`C`), OR
- Workflow is **`design-first`**, OR
- `window.__recastAudit()` or `visual-gate.mjs` returned any `FAIL`, OR
- The user passed `--deep-critic`.

**Strict Blind Handoff (Zero Builder Rationale):** Give the Critic ONLY `DESIGN.md`, Before + After screenshots (plus `.recast/mockups/_approved/` screenshots on `Design First` runs for **anti-drift fidelity**), `slop-scan.mjs` Before -> After diff, and `window.__recastAudit()` JSON across all routes.

Require strictly **6 crisp lines**:
1. **Disposition:** one word: `recapture | rebuild | fix | ship`
2. **Wow / Transformation & Blueprint Fidelity check (for `redesign`):** Would a human looking at Before vs After for 1 second feel a genuine flagship-level upgrade (not timid tweaks on the old skeleton)? On `Design First`, does After stay faithful to the approved HTML blueprint without visual drift?
3. **Regression check:** What did Before do better (density, scannability, contrast, above-the-fold data)? Or `None`.
4. **AI Filler & Wave-2 Slop check:** Any duplicate nav/KPI, colored left stripe, arrow spam, 3-card grid, or generic AI tell? Or `None`.
5. **Frontend & Table Craft check:** Any shifted row action buttons, missing pagination on long lists, inconsistent tab counts, ugly native tooltips, or accent-colored null dashes? Or `None`.
6. **Single highest-leverage remaining craft gap:** 1 concrete `file:line` or visual fix, or `None`.

If `fix` or `rebuild`, apply all material fixes in **1 batched round**. **Strict No-DOM-Only Sign-Off Rule:** never close a `FAIL_DEFECT`, `FAIL_SLOP_OR_FILLER`, `FAIL_TOO_TIMID`, or Critic `fix`/`rebuild` pass using DOM scripts alone -- you **MUST** capture **Render #3** screenshots of every modified route (desktop + mobile), visually inspect the updated pixels, and re-run `visual-gate.mjs compare` (Path A) before handing off.

---

## 5. Post-Run Taste Capture & Compounding Vault Promotion Loop

1. **Taste Capture (`learn-taste`):** If the user edits a value, points out a miss, or rejects a pattern after handoff, generalize to the **component-class level** (e.g., *"All conditional table row actions keep a fixed square slot"*), propose a strict 1-line rule + exact value + *why* for `DESIGN.md` (and a lint/DOM check if mechanically testable), and write only what the user confirms.
2. **Mockup Cleanup & Opt-In Local Example Promotion (Never Automatic, Zero Auto-Upload):** On `Design First` runs, ask in 1 line whether to delete `.recast/mockups/` cleanly or keep/archive it locally. When a `redesign` (`A`) or `custom` (`C`) run achieves a clean `ship` verdict (`dom-audit` clean with 0 issues & 0 unresolved `reviews` + `--kept dropped=0` + 4-pillar validation pass + Render #2/#3 visual check + `visual-gate.mjs PASS` or native verification + Blind Critic `ship`), offer in **1 concise line** to save the shipped `DESIGN.md` + optional local screenshot into `~/.agents/vaults/recast/shipped/<slug>/` via `node <skill-dir>/scripts/example-vault.mjs promote --opt-in ...`. Never write without explicit user opt-in, never send private assets to external services, and never upload automatically. For voluntary public contribution governance (offline draft export -> mandatory human privacy/IP/licensing/quality review -> curation & benchmarking -> tagged release), follow [`reference-vault.md`](./reference-vault.md).

---

*License & modifications: Original Recast prose is MIT-licensed ([`../LICENSE`](../LICENSE)). Modified/adapted critique, Break-It, Taste Capture, and inspection elements from `pbakaus/impeccable` (`Copyright 2025 Paul Bakaus`, Apache-2.0), `emilkowalski/skills` (MIT), and `Leonxlnx/taste-skill` (MIT) retain their original licenses in [`../NOTICE.md`](../NOTICE.md) and [`../LICENSES/Apache-2.0.txt`](../LICENSES/Apache-2.0.txt).*
