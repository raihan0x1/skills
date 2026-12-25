# Phase 4 -- Live QA and verdict

Run after implementation for polish, Design First, and Direct Code. Test the current build against the audit findings, project requirements, and choices recorded in the interview. Check anti-drift fidelity by verifying the agreed hierarchy, signature artifact, copy, actions, theme, responsive behavior, and motion on the rendered product. Inspect the final UI itself. Skip image comparisons, external uploads, and extra review stages.

## 1. All-route DOM and open-state checks

Run the probe below across every reachable route and tab on desktop (`1440x900`) and mobile (`390x844`) in light and dark. Record any unavailable state. Pass the printed expression directly to `page.evaluate(probe)` or equivalent and await the promise it returns (raw CDP needs `awaitPromise: true`), then inspect `issues`, `reviews`, and `pass`. Repeat on open controls.

```bash
# One command for a static page or a route that needs no login:
node <skill-dir>/scripts/page-check.mjs <page.html | http://localhost:PORT/route>

# Signed-in routes and open controls: print the browser IIFE (Playwright page.evaluate(), CDP, or `orca eval`):
node <skill-dir>/scripts/dom-audit.mjs --print
```

The probe checks these failure classes:
1. `overflow` (`scrollWidth > innerWidth + 1`)
2. `table-action-drift` (identical row actions drifting `> 1px` on X-axis) + `unpaginated-table` (`> 20` rows with no pagination) + **`mini-table-pagination`** (`1 / 1` pagination bar noise on `<= 10`-row tables)
3. `undersized-hit-targets` (`< 24px` desktop / `< 40px` mobile on `button`, `a[href]`, `[role="tab"]`, `[role="switch"]`, `[role="checkbox"]`, `[role="radio"]`, `summary`, and checkbox/radio inputs, accounting for `::after`/`::before` hit-slop and wrapping `<label>`)
4. **`low-contrast-control`** (WCAG 2.1 ratio `< 3.0:1` on enabled buttons, links, and tabs with alpha/opacity compositing over effective background)
5. **`low-contrast-text`** (WCAG 2.1 AA `< 4.5:1` normal / `< 3.0:1` large on visible body, subtitle, label, table cell, tab, and muted text, plus a `reviews` warning for thin `<= 14px` dark-mode text using `-webkit-font-smoothing: antialiased`)
6. **`truncated-topbar-control`** (`scrollWidth > clientWidth + 2` inside `<header>`/`<nav>` controls)
7. `native-title-tooltips` (`button[title]` / `a[title]` without `aria-describedby` / `data-tooltip`)
8. `inconsistent-tab-counts` (`>= 3` tabs mixing counted and uncounted labels)
9. `broken-images` (`naturalWidth === 0`)
10. **`unloaded-webfonts`** (declared `@font-face` rules that errored or left an actively used primary webfont family with zero loaded faces)
11. **`stuck-hidden-reveal`** (visible in-viewport headings, sections, or reveal containers stuck at `opacity: 0`)
12. **`svg-system-font-hero`** (large rendered `<svg>` hero/banner cards using generic OS system fonts for headline typography)
13. `page-size-spacing` checks the visible value-to-icon gap (`8px` minimum) or estimates native clearance using the widest option and a `16px` arrow allowance. `page-size-popup-theme` flags a large luminance reversal between trigger and open `aria-controls` popup. `page-size-option-contrast` flags enabled option text below `4.5:1` on measurable surfaces. Inspect deliberate inversions and native estimates on the target platform.
14. **`unloaded-css-image`** (a mask, background, or border image URL that fails to load; a failed mask hides the whole element, text included)
15. Marked art (`reviews` only): put `data-must-see="<name>"` on art that has to stay visible. The probe reports it when it is hidden or when less than half of it is visible because of a shift, clipping, or opaque content on top. Unmarked art is never checked.

**Open-state gate:** `pass` covers detected issues only. Resolve `reviews` before sign-off. Check every distinct footer and other changed menu in the same theme/viewport matrix on each affected route. Tab to a visible focus ring, open by pointer and keyboard, inspect hover, active, selected, and disabled states, contrast, portal theme, clipping, and stacking. Rerun the probe while open. Arrow to another option, Escape without changing the value, reopen, and commit with Enter. Check focus return, Tab onward, outside dismissal, actual row count, page reset, and URL. Restore state after testing. Record route, theme, viewport, and outcome. Native OS menus can be absent from DOM and page captures. Test light and dark app themes against both OS appearances, especially a light app on a dark OS. Check option text against its actual background in each state. Inspect locally or report that check as pending.

---

## 2. 4-Pillar Validation (Flows, Accessibility, Responsiveness & Performance)

Run on the primary routes (Desktop `1440x900` + Mobile `390x844`, Light & Dark):
1. **Flows & Wiring:** `console.error === 0`, zero uncaught exceptions. Click filter/tab/sort/pagination/search controls and signature artifact interactions; confirm real DOM + URL param changes (persisting across reload and Back/Forward), 3-way empty/zero-match/error states, preserved confirmation flows (payments/approvals/irreversible actions stay protected), and `slop-scan.mjs <ui-root> --kept <snapshot>` `dropped=0` with zero undeclared CSS custom properties. Spot-check `js_palette_css_vars`: these have no CSS declaration and were excused only because a script builds variable names from an object with matching keys.
2. **Accessibility (A11y):** WCAG contrast (`>= 4.5:1` text, `>= 3.0:1` interactive controls/focus rings in Light+Dark and inverted dark panels); `Tab`/`Shift+Tab`/`Arrow`/`Enter`/`Escape` keyboard support with visible `:focus-visible`; modal focus trap & exact trigger focus return; semantic landmarks/labels; open-state picker parity across OS appearances; `prefers-reduced-motion` safety.
3. **Responsiveness, 30% Interruption & Break-It Stress Probes:**
   - **Mid-Flight Interruption (`30%` Reversal Check):** Open primary dropdown/popover/dialog, then close/Escape `~70-100ms` later (~30% into transition). Confirm smooth reversal without jumping to full open, never ignoring clicks, and `pointer-events: none` while closing so background clicks succeed immediately.
   - **Ephemeral Break-It Stress Probes (Reload Clean Immediately After):**
     - **Worst-case strings:** inject `"Aleksandra Wisniewska-Kowalczyk"` and `"bartholomew.fitzgerald@northwind-industries-holdings.example.com/workspaces/01a28f36"` into 1 heading, 1 table cell, and 1 badge/nav item. Assert `scrollWidth <= innerWidth`, child right edge contained, and trailing actions un-squished.
     - **Short-viewport 4x tall overlay:** open primary modal/drawer at `390x667` and `1280x600`, duplicate body 4x temporarily, assert all 4 edges stay inside viewport (catching Tailwind v4 double-translate centering bugs), close/submit stays reachable, and inner scroll container scrolls (`scrollTop` advances).
     - **Reload clean** before checking the final UI.
4. **Performance & Stability:** Verify zero layout shift (CLS) on button state changes (`inline-grid`), tab weight switches, skeleton-to-content reveals, and media (`aspect-ratio`); zero `transition: all` or `will-change: all`; Canvas 2D loops paused off-screen; stable domain ID keys + memoized derived table transforms; conditional pagination or virtualization on large datasets; lazy-loaded heavy below-the-fold libraries; perceived responsiveness `< 400ms`.

---

## 3. Prove outcomes

- Execute each agreed acceptance check in a test environment. Record the route, action, expected result, and actual observation. Use real input. A success toast alone cannot prove a save. Reload and check the updated value. Exercise failure and retry as well. Never perform a real payment, destructive operation, or external send for QA.
- Use the same snapshot from Phase 1. Require `kept_check.dropped_count` = 0, zero Wave-2 pile-up files, and zero conditional row action drift. Review the final rendered screen for clipping, hierarchy, readable content, loaded webfonts, and state feedback. Run applicable build and project checks. Keep unrelated pre-existing failures visible.
- Record every required check. For untested items include the reason and the affected task. Count unresolved native menu reviews even if the probe returned `pass`. Treat an actual defect as a failure and an unavailable environment, missing permission, or tool as a blocker.

## 4. Report a verdict

Write the current run's observations to a fresh private JSON file outside the repo. Replace all values with measured results. Add an entry per required flow and all unresolved checks. Use `null` for unknown measurements and `blocked` for concrete blockers. Include only applicable project checks in `project_checks_pass`.

```json
{
  "dom_audit_pass": true, "dom_issues_count": 0, "unresolved_reviews_count": 0,
  "wiring_dropped": 0, "wave2_pileup_files": 0,
  "project_checks_pass": true, "rendered_ui_pass": true,
  "flows": [
    {"action": "F1 /settings save display name", "expected": "Name persists after reload",
     "observed": "Old name returned after reload", "pass": false}
  ],
  "accessibility_pass": true, "responsive_pass": true, "performance_pass": true,
  "blocked": [], "unverified": []
}
```

Run `node <skill-dir>/scripts/privacy-gate.mjs check-quality --evidence <private-qa.json> --json`. It evaluates reported evidence locally without uploading or saving anything. It cannot run the browser or detect omitted tasks. Do not mark an item true without evidence. Missing data and old evidence with no live flow results require fresh QA.

- **FAIL** means a check exposed a defect. Fix within scope, repeat affected flows and regression checks, and evaluate updated evidence.
- **BLOCKED** means a concrete obstacle prevented verification. Name it and the checks it affects.
- **UNVERIFIED** means evidence is missing, invalid, or still needs review.
- **PASS** requires all checks to pass, zero open reviews, and no blockers or untested requirements.

When several apply, surface all remaining issues even if the overall verdict is FAIL. Report what changed, evidence for resolved findings, what still needs work, and deferred scope.

---

*License & modifications: Original Recast prose is MIT-licensed ([`../LICENSE`](../LICENSE)). Modified/adapted critique, Break-It, Taste Capture, and inspection elements from `pbakaus/impeccable` (`Copyright 2025 Paul Bakaus`, Apache-2.0), `emilkowalski/skills` (MIT), and `Leonxlnx/taste-skill` (MIT) retain their original licenses in [`../NOTICE.md`](../NOTICE.md) and [`../LICENSES/Apache-2.0.txt`](../LICENSES/Apache-2.0.txt).*
