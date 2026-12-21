# Design Before Code

Use only for Design First. The user should try the actual proposed flow, request changes in chat, and reopen it beside the conversation. No production edits, dependency changes or edits to project design docs during review.

## 1. Keep review files local

Work from the project root. Use a fresh private folder under `.recast/mockups/<run-id>/r01/` for each run and a new sibling for each revision. Never reuse or clear an old folder. Check for symlink escapes before writing. In Git, check `git check-ignore` and resolve the local exclusion file with `git rev-parse --git-path info/exclude`. If necessary, append `/.recast/mockups/` once to the local exclude file, preserving existing entries. Verify the result. Never stage previews, expose actual records, use external hosting or change tracked ignore files for a preview.

For a single screen, open directly on the proposed interface in a self-contained `index.html` with inline styles and classic scripts. Make the proposed task usable immediately. For multiple routes, share local assets so a change to one token or animation applies everywhere.

```text
.recast/mockups/<run-id>/r01/
├── index.html      # Hub navigator linking every page + route status & batch overview
├── tokens.css      # OKLCH Light + Dark parity tokens, on-stage tokens, type scale, spacing, radii
├── shared.css      # App shell, layout primitives, buttons, tables, forms, modals, --ease-out, @starting-style
├── motion.js       # Theme toggle (double-rAF flush), modals/drawers, sliding tabs, instant tooltips, toast, Cmd+K
└── <page>.html     # 1 file per page using realistic domain copy & data extracted in Phase 1
```

**Strict mockup rules:**
- **Zero CDN and zero network requests.** Use inline assets or sibling files. Load shared JavaScript with a classic `<script src="./motion.js" defer></script>`. Avoid module loading and `fetch()`. Test over `file://` so double-clicking the entry also works.
- **Sanitized realistic product truth:** Populate pages with authentic navigation labels, layout density, table columns, and sanitized realistic placeholder values adapted from the Phase 1 repo audit (never lorem ipsum, never invented marketing filler, never Wave-2 slop pile-ups, and never live user PII, secrets, or tokens).
- **Live craft & motion feel:** Wire the real core interactions that fit the product's Visitor Mode from the agreed brief -- Light/Dark toggle (`color-scheme`), `scale(0.96)` button press (`150ms --ease-out`), origin-aware `@starting-style` popovers/modals/drawers, sliding active tab indicator, instant `[data-instant]` tooltips, SVG self-drawing checkmark on copy/checkbox, input clear dissolve, skeleton reveal, and `Cmd+K` when `Operate >= 4` routes. Keep niche animations contextual to actual widgets in the app.
- **Preserve product semantics:** Keep required confirmation flows (`ConfirmDialog` for payments, approvals, irreversible ops), table action slot alignment, and pagination geometry visible in the mockup so slicing inherits honest UX.

---

## 2. Page Coverage & Large-App Batching

- **Small and medium projects (`<= 6` routes).** Build every in-scope page in one pass. Add the navigation hub only for multiple routes.
- **Large apps (`> 6` routes/pages):** Group routes by module or layout archetype (e.g., *Core/Dashboard*, *Data/Tables*, *Forms/Settings*, *Auth/Public*) and work in batches:
  1. **Batch 1 (`4-6` core & unique-pattern pages + shared CSS/JS):** Cover every distinct layout archetype, shell, primary table/form, modal/drawer, and signature motion where applicable. List all remaining grouped routes clearly in `index.html`.
  2. Review and lock the visual direction, tokens, shell, and motion with the user on Batch 1 first so major layout changes never trigger rework across 15+ files.
  3. Once Batch 1 clicks, ask the user whether to **generate Batch 2+ HTML for the remaining pages** (full 100% HTML coverage) or **explicitly approve implementation of all remaining routes** using the locked blueprint.

---

## 3. Open the revision

1. Open the local entry in a test browser. Evaluate the IIFE printed by `node <skill-dir>/scripts/dom-audit.mjs --print` on desktop and mobile, light and dark. Exercise the core path, links, keyboard, interrupted motion and empty/error states. Resolve layout and contrast defects. This is a prototype check only.
2. Pick **one** available surface below, honoring the user's preference. Always give a clickable absolute file link, revision, suggested action and known simulation limits. Keep chat and preview visible together where possible.

| Environment | How to open |
|---|---|
| Orca with a bundled CLI | Run `node "<skill-dir>/scripts/preview.mjs" ".recast/mockups/<run-id>/r01/index.html" --orca`. The helper uses `ORCA_CLI_COMMAND` to open a new browser pane on the right. Keep its returned page ID. Check the loaded title or a unique control on that page. |
| Claude or Codex with an embedded preview | Use the same command with `--describe` to obtain the encoded file URL, then open it in the host's own side panel if it supports local HTML and relative assets. Use the actual available preview tool. Never upload files to get a preview. |
| Local terminal or unavailable embedded preview | Omit flags to request the default browser via macOS `open`, Linux `xdg-open` or the Windows URL handler. If Orca refuses a local URL or cannot split, use this fallback once. |
| Remote, headless or opener unavailable | Use `--describe` and give the local path plus a way to open the whole folder on the user's machine. A `link-only` result means no browser was launched. |

A launch request does not prove the user sees the page. On error give the path and reason. Avoid duplicate tabs and do not replace a user's unrelated browser page.

## 4. Revise and hand off

- Invite the user to try a concrete task, then ask what to revise or whether to implement this revision. Wait. Never interpret silence, preview generation, a design preference or a prototype check as implementation approval.
- For each change, preserve previous work, including user edits. Copy only the editable local assets to a new revision, update the affected screens and shared files, and rerun the checks. State what changed and why. Reuse the same preview pane. In Orca get the new URL with `--describe`, confirm the pinned tab still shows this run, then use the bundled CLI's `goto --page <id> --url <url> --json`. If the tab has been repurposed, create a new preview. Offer another revision or implementation.
- After **explicit approval of this revision for implementation**, record the revision, scope, approved interactions and outstanding limitations under its own `_approved/` directory. Revisions invalidate earlier approval. When asked for a prototype only, deliver it and stop.
- Translate the approved design into project primitives and real data, then go directly to Phase 4. Leave review files local unless the user requests cleanup.

---

*License: Original Recast documentation is MIT-licensed ([`../LICENSE`](../LICENSE); see [`../NOTICE.md`](../NOTICE.md)).*
