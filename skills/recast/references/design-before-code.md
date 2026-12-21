# Design Before Code -- Interactive HTML Blueprint (Phase 2.5)

Load **ONLY** when the user selects **Design First** in Phase 2. Skip completely when Workflow is **Direct Code**.

Goal: produce a fast, interactive, 100% vanilla HTML/CSS/JS visual and motion blueprint of the redesigned app so the user can click through real pages, test Light/Dark themes and animations, and revise freely before any production framework code is touched.

---

## 1. Workspace Hygiene & Folder Layout

Save all generated mockups in `.recast/mockups/` at the repository root. When inside a git repo, resolve the local exclude file path with `git rev-parse --git-path info/exclude` and append `.recast/` (only if not already listed) so standard clones and git worktrees both stay clean without touching tracked `.gitignore` (skip if not a git repo). Stay inside the workspace so sandboxed agents work cleanly.
If `.recast/mockups/` already exists from a prior run, confirm with the user before replacing it, and always clear stale files inside `.recast/mockups/_approved/` before capturing new approved shots.
*(Note: `slop-scan.mjs` automatically ignores dot-prefixed directories like `.recast/`, so mockups never pollute `--before`/`--kept` snapshots.)*

Use a **zero-CDN, offline-ready shared vanilla architecture** so editing one token or animation updates every page simultaneously and maps 1:1 to Phase 3 Shared Primitives:

```text
.recast/mockups/
├── index.html      # Hub navigator linking every page + route status & batch overview
├── tokens.css      # OKLCH Light + Dark parity tokens, on-stage tokens, type scale, spacing, radii
├── shared.css      # App shell, layout primitives, buttons, tables, forms, modals, --ease-out, @starting-style
├── motion.js       # Theme toggle (double-rAF flush), modals/drawers, sliding tabs, instant tooltips, toast, Cmd+K
└── <page>.html     # 1 file per page using realistic domain copy & data extracted in Phase 1
```

**Strict mockup rules:**
- **Zero CDN, classic `<script defer>`, & zero network fetches:** Link only sibling files (`./tokens.css`, `./shared.css`, and classic `<script src="./motion.js" defer></script>` -- never `type="module"`, never `fetch()`, and never `cdn.tailwindcss.com`) so every page works identically over `file://` double-click and local HTTP servers.
- **Sanitized realistic product truth:** Populate pages with authentic navigation labels, layout density, table columns, and sanitized realistic placeholder values adapted from the Phase 1 repo audit (never lorem ipsum, never invented marketing filler, never Wave-2 slop pile-ups, and never live user PII, secrets, or tokens).
- **Live craft & motion feel:** Wire the real core interactions that fit the product's Visitor Mode from `DESIGN.md` -- Light/Dark toggle (`color-scheme`), `scale(0.96)` button press (`150ms --ease-out`), origin-aware `@starting-style` popovers/modals/drawers, sliding active tab indicator, instant `[data-instant]` tooltips, SVG self-drawing checkmark on copy/checkbox, input clear dissolve, skeleton reveal, and `Cmd+K` when `Operate >= 4` routes. Keep niche animations contextual to actual widgets in the app.
- **Preserve product semantics:** Keep required confirmation flows (`ConfirmDialog` for payments, approvals, irreversible ops), table action slot alignment, and pagination geometry visible in the mockup so slicing inherits honest UX.

---

## 2. Page Coverage & Large-App Batching

- **Small & medium apps (`<= 6` routes/pages):** Generate **100% of pages** (`index.html` + every `<page>.html` sharing `tokens.css`, `shared.css`, `motion.js`) in a single pass.
- **Large apps (`> 6` routes/pages):** Group routes by module or layout archetype (e.g., *Core/Dashboard*, *Data/Tables*, *Forms/Settings*, *Auth/Public*) and work in batches:
  1. **Batch 1 (`4-6` core & unique-pattern pages + shared CSS/JS):** Cover every distinct layout archetype, shell, primary table/form, modal/drawer, and signature motion. List all remaining grouped routes clearly in `index.html`.
  2. Review and lock the visual direction, tokens, shell, and motion with the user on Batch 1 first so major layout changes never trigger rework across 15+ files.
  3. Once Batch 1 clicks, ask the user whether to **generate Batch 2+ HTML for the remaining pages** (full 100% HTML coverage) or **start slicing all pages immediately** using the locked blueprint.

---

## 3. Pre-Check, Preview & Open Revision Loop

1. **Automated Pre-Check Before Hand-Off:** Serve `.recast/mockups/` locally (or open in a local browser session) and run `node <skill-dir>/scripts/dom-audit.mjs --print` on the generated HTML pages across Desktop (`1440x900`) and Mobile (`390x844`) in Light and Dark. Fix any horizontal overflow, `low-contrast-control`, clipped topbar, or misaligned table actions **before** showing the mockup to the user.
2. **Present for Interactive Review:** Open `index.html` (via embedded/local browser or clickable local link), summarize the pages and interactive animations ready to test, and **STOP** for user review.
3. **Fast Open Revision Loop:** Apply every user revision directly in `.recast/mockups/` (`tokens.css` / `shared.css` for global palette, spacing, or motion tweaks; specific `<page>.html` for layout/copy changes), re-run the quick `dom-audit.mjs` check on touched pages, and iterate as many rounds as the user wants until they explicitly approve (**"Approve" / "Gas slicing"**).
4. **Lock the Approved Blueprint:** Clear any stale files in `.recast/mockups/_approved/`, then capture settled screenshots of the approved primary mockup screens (Desktop + Mobile, active themes) inside `.recast/mockups/_approved/` so Phase 4's Blind Critic can verify **anti-drift visual fidelity** between the approved HTML and the sliced app.

---

## 4. Slicing Handoff & Post-Ship Cleanup

- **Blueprint Only (Never Copy-Paste Raw HTML):** In Phase 3, treat `.recast/mockups/` as the locked **visual and motion specification** alongside `DESIGN.md`. Translate `tokens.css` and motion rules into the app's Shared Primitives first (Step 3.1), then slice each route onto the project's real framework components, existing accessible Select/controls, live API hooks, async race guards, form validation, `ConfirmDialog`, pagination, and fixed-slot table actions (`slop-scan.mjs --kept` stays `dropped=0`).
- **Post-Ship Lifecycle (Phase 4 Step 5):** After Phase 4 reaches a clean `ship` verdict, ask the user in 1 line whether to **delete `.recast/mockups/` cleanly** (recommended default) or **keep/archive it** locally (or promote `DESIGN.md` + verified screenshots opt-in via `example-vault.mjs promote --opt-in`).

---

*License: Original Recast documentation is MIT-licensed ([`../LICENSE`](../LICENSE); see [`../NOTICE.md`](../NOTICE.md)).*
