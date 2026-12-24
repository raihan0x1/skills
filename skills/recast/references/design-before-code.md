# Design Before Code

Use only for Design First. The user should try the actual proposed flow, typography, signature artifact, and motion in a browser, request changes in chat, and reopen revisions beside the conversation. Keep production code, dependencies, and project design docs untouched during review.

## 1. Keep review files local

Work from the project root. Use a fresh private folder under `.recast/mockups/<run-id>/r01/` for each run and a new sibling (`r02/`, `r03/`) for each revision. Never reuse or clear an old folder. Check for symlink escapes before writing. In Git, check `git check-ignore` and resolve the local exclusion file with `git rev-parse --git-path info/exclude`. If necessary, append `/.recast/mockups/` once to the local exclude file, preserving existing entries. Verify the result. Never stage previews, expose actual records, use external hosting, or change tracked ignore files for a preview.

Before choosing the file layout, check the host:

1. **Validator:** find the host's own validator (theme linter, schema, manifest check). Run it on a minimal sample now and on every revision. If there is none, say so.
2. **Limits:** look up its size and element limits (file bytes, node count, allowed tags and attributes). Record them with the current usage of each revision.
3. **Preview pane:** open a two-file test page (HTML plus a sibling script) in the pane the user will look at. If the sibling does not load, inline everything into one HTML file.

For a single screen, open directly on the proposed interface in a self-contained `index.html` with local sibling fonts/assets and classic scripts so the proposed task works immediately. For multiple routes, share local assets so a change to one token, font, or animation applies everywhere.

```text
.recast/mockups/<run-id>/r01/
├── index.html      # Hub navigator linking every page + route status (or direct screen for 1 route)
├── fonts/          # Bundled local .woff2 font files (zero CDN, zero system-font fallback)
├── tokens.css      # @font-face + OKLCH/color-mix Light & Dark parity tokens, --panel tokens, scale, spacing
├── shared.css      # App shell, asymmetric grids, buttons, tables, forms, modals, --ease-out, @starting-style
├── motion.js       # Theme toggle (double-rAF flush), modals/drawers, sliding tabs, instant tooltips, toast, Cmd+K, signature artifact
└── <page>.html     # 1 file per in-scope page using realistic domain copy & data extracted in Phase 1
```

---

## 2. Full `r01` Ready Gate (Strict Mockup Rules)

Complete all five criteria on `r01` **before** presenting the preview to the user so the first revision feels ship-ready rather than a rough wireframe:

1. **Zero CDN & Bundled Local `.woff2` Fonts:** Make zero network requests so double-clicking over `file://` works offline. Copy real `.woff2` font files from the project, installed packages (`@fontsource`), or local caches into `./fonts/` and load them via `@font-face` in `tokens.css`. Load shared JavaScript with classic `<script src="./motion.js" defer></script>` (avoid ES module loading and `fetch()` over `file://`). Verify `document.fonts` reports loaded faces with zero `unloaded-webfonts` issues so `r01` never degrades silently to OS system or `Menlo` fallback fonts.
2. **Complete In-Scope Page Coverage:**
   - **Small and medium projects (`<= 6` routes):** Build **every** in-scope page on `r01` with complete navigation links and working subpage flows (never ship 1 fleshed-out route alongside empty stubs). Add the hub navigator only when multiple routes exist.
   - **Large apps (`> 6` routes/pages):** Group routes by module or layout archetype (*Core/Dashboard*, *Data/Tables*, *Forms/Settings*, *Auth/Public*) and ship **Batch 1 (`4-6` core & unique-pattern pages + shared CSS/JS/fonts)** first, listing all remaining grouped routes in `index.html`. Once Batch 1 is locked, ask whether to generate Batch 2+ HTML or explicitly approve implementation of all remaining routes from the locked blueprint.
3. **Sanitized Realistic Product Truth:** Populate every page with authentic navigation labels, layout density, table columns, and sanitized realistic placeholder values adapted from the Phase 1 audit -- never lorem ipsum, never invented marketing filler, never Wave-2 slop pile-ups, and never live user PII, secrets, or tokens.
4. **Medium-Honest Craft & Live Choreography on `r01`:** Wire the agreed authentic visual path (Typographic/Hairline, Live Product/Data Specimen, or Original Art-Directed Asset) AND appropriate choreography right in `r01`: Light/Dark toggle (`color-scheme`), inverted active pills, `scale(0.96)` press (`150ms --ease-out`), origin-aware `@starting-style` overlays, sliding active tab indicator, instant `[data-instant]` tooltips, SVG self-drawing checkmark, fail-open scroll reveals, and `Cmd+K` when `Operate >= 4` routes. Never pad static editorial screens with fake dashboard widgets or hand-coded `<svg>` heroes outside the [vector-only host exception](./creative-synthesis.md#vector-only-hosts). Preserve required confirmation flows (`ConfirmDialog`), table action slot alignment, and pagination geometry.
5. **Pre-Presentation Self-Audit (Probe + Vision Slop Kill Pass):** Run `slop-scan.mjs` on the preview folder, open the local entry in a headless/test browser, run `node <skill-dir>/scripts/dom-audit.mjs --print` across desktop (`1440x900`) and mobile (`390x844`) in **both light and dark**, and **visually open the rendered desktop/mobile screenshots** to run the 5-Second Slop Kill List from [creative synthesis](./creative-synthesis.md). Resolve any Wave-2 pile-up, `svg-system-font-hero`, `low-contrast-text`, `low-contrast-control`, `unloaded-webfonts`, `unloaded-css-image`, `stuck-hidden-reveal`, overflow, hit-target, or visual slop defect **before** showing `r01` (or any Phase 2 visual preview / banner) to the user. Exercise core paths, links, keyboard, interrupted motion, and empty/error states. This is a prototype check only.

---

## 3. Open the revision

Pick **one** available surface below, honoring the user's preference. Always provide a clickable absolute file link, revision number, suggested action to try, and known simulation limits. Keep chat and preview visible together where possible.

| Environment | How to open |
|---|---|
| Orca with a bundled CLI | Run `node "<skill-dir>/scripts/preview.mjs" ".recast/mockups/<run-id>/r01/index.html" --orca`. The helper uses `ORCA_CLI_COMMAND` to open a new browser pane on the right. Keep its returned page ID. Check the loaded title or a unique control on that page. |
| Claude or Codex with an embedded preview | Use the same command with `--describe` to obtain the encoded file URL, then open it in the host's own side panel if it supports local HTML and relative assets. Use the actual available preview tool. Never upload files to get a preview. |
| Local terminal or unavailable embedded preview | Omit flags to request the default browser via macOS `open`, Linux `xdg-open`, or the Windows URL handler. If Orca refuses a local URL or cannot split, use this fallback once. |
| Remote, headless or opener unavailable | Use `--describe` and give the local path plus a way to open the whole folder on the user's machine. A `link-only` result means no browser was launched. |

A launch request does not prove the user sees the page. On error give the path and reason. Avoid duplicate tabs and do not replace a user's unrelated browser page.

## 4. Revise and hand off

- Invite the user to try a concrete task, then ask what to revise or whether to implement this revision. Wait. Never interpret silence, preview generation, a design preference, or a prototype check as implementation approval.
- For each change, preserve previous work, including user edits. Copy only the editable local assets (including `./fonts/`) to a new revision (`r02/`, `r03/`), update the affected screens and shared files, and rerun the `dom-audit.mjs` + screenshot self-audit. State what changed and why. Reuse the same preview pane: in Orca get the new URL with `--describe`, confirm the pinned tab still shows this run, then use the bundled CLI's `goto --page <id> --url <url> --json` (create a new preview if the tab was repurposed). Offer another revision or implementation.
- After **explicit approval of this revision for implementation**, record the revision, scope, approved interactions, and outstanding limitations under its own `_approved/` directory. Revisions invalidate earlier approval. When asked for a prototype only, deliver it and stop.
- Translate the approved design into project primitives and real data, then go directly to Phase 4. Leave review files local unless the user requests cleanup.

---

*License: Original Recast documentation is MIT-licensed ([`../LICENSE`](../LICENSE); see [`../NOTICE.md`](../NOTICE.md)).*
