# Audit and visual direction

## 1. Start from the task

First capture a concise internal **Design Brief** (product goal, medium: `web-app|editorial-readme|static-banner`, Visitor Mode, surface `dashboard|landing|portfolio|mobile|system`, domain keywords, target polarity `light|dark|both`, primary pilot route, and hard constraints such as preserved payment/approval confirmations or brand requirements). Visually open real in-repo visual assets (existing logos, screenshots, artwork, and `.woff2` fonts inside the target project) so you ground recommendations in reality -- never silently pull artwork or tokens from sibling repos without user opt-in. Then run `slop-scan.mjs` and trace the live rendered path inline (`tokens -> Shell -> Shared Primitives -> Primary Routes`). Rank findings by `User Impact x Blast Radius`:

### A. Primary Task Flow & UX Psychology Laws
- **Fitts's Law:** Comfortable reach targets (`>= 40-44px` mobile, `>= 24px` desktop, spacious primary CTA); place controls next to the content they affect.
- **Hick's Law & Cowan Limit:** Group related actions; keep frequent choices visible and defer low-frequency options when this reduces decision time.
- **Doherty Threshold (`< 400ms`):** Show immediate feedback on slow paths; use optimistic UI only with real recovery and backend-supported rollback.
- **Von Restorff & Peak-End Rule:** Make ONE primary focal centerpiece visually unmistakable per screen; invest craft polish in high-emotion endpoints (first-run empty state, save/copy confirmation, error recovery).
- **14 Unhappy States Matrix:** Empty (0 items), single-item pluralization, huge list (1000+ rows), slow (`> 1s`), error recovery (preserve typed input), double-submit, URL refresh/deep-link, permission/read-only, and narrow (`360-390px`).
- **Placebo Controls:** Flag search boxes that do not filter, buttons that only toast, dead `#` links, or inert tabs.

### B. Shared Primitives, Data UX & Fix-Cost Ladder
- **Data-Heavy Frontend Audit:** Check pagination, fixed-slot row action alignment, sorting, debounced search, consistent collection tab counts, accessible `ConfirmDialog` vs reversible Undo toasts, instant tooltips, `Cmd+K` (`Operate >= 4` routes), null/empty cell semantics, and undeclared `var(--*)` CSS custom properties against the single-source-of-truth standards in [craft recipes](./senior-craft-recipes.md).
- **Select Discovery:** Trace Select imports through UI exports, wrappers and a working caller. Check the rendered trigger and popup, keyboard support and form behavior. A Select wrapping a native picker still needs OS review.
- **Shared Primitive Owners:** Read `shared_primitive_owners` from `slop-scan.mjs`. Locate `tokens`, `Button` (`size="icon"`), `Select`, `Tooltip`, `Toast`, `TablePagination`, `DataTable`, `Popover/Dialog`, and `Shell`, trace callers, and plan shared fixes once.
- **Fix-Cost Ladder:** `1. Delete clutter/duplication -> 2. Reuse accessible house controls -> 3. Native platform when it fits closed and open -> 4. Correct exact value -> 5. Add (only when it lifts real user clarity or focal craft)`.
- **Zero-Filler Law:** Never fake a redesign by bolting on duplicate navigation cards, redundant KPI strips repeating filter tab counts, or 3-card arrow prompt grids.

---

## 2. Turn the audit into visual options

Show the user the evidence first. Prioritize blockers and frequent friction. Include all open items, grouped by impact, even if some fall outside the requested scope. A useful finding reads like this:

> F1 . Orders on mobile. The action menu covers the current status. Reviewers lose the context they need to decide. Keep the order ID and status visible while reviewing. Test opening an order, cancelling and returning to the same row with focus intact.

Label each basis accurately: a project requirement or accessibility criterion carries different weight from a usability heuristic or aesthetic choice. Use Fitts, Hick, and Doherty as prompts to investigate; numeric targets below are starting points unless a project rule applies.

For a redesign, retain product behavior, brand constraints, and required confirmations while originating a stronger, medium-honest architecture using [creative synthesis](./creative-synthesis.md):
1. **Standalone Originality & Subtractive Gate:** Always originate at least one genuinely standalone direction native to the target medium (only offer sibling-brand sync as an explicit optional choice when relevant). Pass the 5-Second Slop Kill List before showing any preview -- zero corner radial glow orbs, zero pill + ALL-CAPS eyebrows, zero chip strips, zero nested stat cards, zero hand-coded system-font `<svg>` heroes, and zero duplicated inventories.
2. **Authentic Visual Path & Domain Material:** Commit cleanly to Typographic & Hairline Architecture, Live Product / Real-Data Specimen, or Original Art-Directed Visual Asset, paired with harmonized OKLCH / `color-mix(in oklab, ...)` tokens, dark-mode optical legibility, and inverted active pills.
3. **Medium-Appropriate Structure & Restraint:** Upgrade flat web-app stacks into asymmetric splits, sticky rails/decks, 12-col telemetry bentos, or master-detail workbenches; keep `Read`/README surfaces linear, scannable, and unboxed.
4. **Render-and-Look Visual Verification:** Render every Phase 2 visual preview, inline visual, or banner in a browser/Chromium and inspect the actual PNG/WebP screenshot with your own eyes before presenting it to the user.

For **polish only**, keep the current composition and apply targeted fixes from [craft recipes](./senior-craft-recipes.md).

---

## 3. Run an adaptive design interview

Resolve one decision at a time. Start with the question whose answer would change the most subsequent work. Inspect docs, code, and the running app before each question. Skip anything already answered, infer engineering details from the repo, and ask only about user intent or trade-offs that matter.

1. Establish audience, primary outcome, scope, non-negotiable brand elements, and pain points. Where docs disagree with the brief, expose the conflict.
2. Describe viable options on the user's screen. Include the finding, principle, concrete change, benefit and drawback for each. Recommend one and explain why. Accept another direction, a user reference, or a delegated choice.
3. Wait for the answer. Follow its implications for hierarchy, navigation, density, type, color, theme, mobile behavior, signature artifact, motion, recovery, and critical states. Surface any new conflict. There is no fixed question count. Stop once remaining details can be derived or have been delegated.
4. Summarize decisions in the working brief. Track finding ID, decision, rejected alternative, reason, owner, and acceptance test. On a changed answer, revisit dependent decisions only. Give the polish plan before asking how to implement a redesign.

### Example branch

> F1 affects operators reviewing many orders. I recommend a split view on desktop. The list stays visible, which makes repeated reviews faster, but the detail pane has less room. A full page gives long forms more space but adds a return trip. Which matters more here, fast review or room to edit?

If speed wins, inspect how selection and Back currently work before asking about preserving filter and scroll position on mobile. If edit space wins, investigate unsaved changes and whether reviewers need a next-order action. Keep the audit checklist open for QA.

---

## 4. Layout and readability checks

1. **4px / 8px Spacing Grid:** Padding/margin/gap values follow 4px (dense tools) or 8px (marketing) increments.
2. **Breakpoint Column Grid:** Desktop 12 cols -> Tablet 8 cols -> Mobile 4 cols (stack cleanly at `360-390px`).
3. **Type Scale Ratio:** Geometric `1.125-1.333` for dense product UI, `1.5+` for expressive display/marketing heroes.
4. **Concentric Nested Radius:** `R_inner = max(0, R_outer - padding - borderWidth)`.
5. **Element-First vs Content-First Sizing:** Atomic controls (button, square icon button, avatar, input) use fixed size tokens; variable-text containers (rows, list items, cards) use `height: auto` + `min-height` + uniform padding.
6. **3-Tier Token Architecture:** Primitive -> Semantic (`--surface`, `--primary`, `--panel`) -> Component, pairing every background with explicit foreground (`--on-*`) tokens.
7. **Soft Black & Soft White (Halation Rule):** Keep large dark canvases/text at `oklch 12-18%` rather than pure `#000000`, and soft off-white page canvases beneath pure white framed elevation cards.
8. **WCAG Contrast Math:** Body/subtitle/muted text `>= 4.5:1` AA, large text and non-text UI borders/icons/focus rings `>= 3.0:1` in BOTH Light and Dark.
9. **Unitless Line-Height Grid Alignment:** Display `1.0-1.2`, Heading `1.15-1.3`, Body `1.5-1.6`, Caption `1.4-1.5`.
10. **Asymmetric Vertical Proximity (Gestalt):** Space ABOVE a heading is `2x-4x` larger than space BELOW it (`margin-top > margin-bottom`).

---

## 5. Visitor Mode Gate & Wave-2 AI Slop Pile-Up Review

- **Visitor Modes:**
  - **Operate** (dashboards, consoles, tools, SaaS apps): Bold identity + unmistakable focal hierarchy + split/workbench efficiency + pagination/table precision + tactile speed + zero decorative clutter.
  - **Persuade** (landing pages, pricing, marketing): Dramatic spatial composition, alternating surface cadence, 1 rich signature artifact/preview, bold type ratio (`1.5+`), razor-sharp copy.
  - **Read** (docs, articles): `65-75ch` measure, scannable sticky outline, calm contrast.
  - **Experience** (portfolios, showcases): Artifact fills the stage; chrome recedes; tactile choreography shines.
- Evaluate tells in context: warm paper, serif display, or subtle motion can be deliberate art direction on `Experience`/`Persuade` while signaling generic boilerplate when piled onto an `Operate` dashboard. Invented product claims are always a defect. Resolve scanner findings before QA.
- **Wave-2 review (clusters of three or more tells on one `Operate` screen):**
  - Generic cream `#F4F1EA` + `Instrument Serif` + 1 italic headline word on ops dashboards -> deliberate polarity & grotesque/sans hierarchy.
  - Colored vertical left border stripes (`border-l-4`) -> subtle tint, status dot, or crisp hairline.
  - 3 identical bordered icon cards in a row (empty-state trios) -> asymmetric split, flush hairline rows, or inline starter chips.
  - Arrows (`->`) on every CTA/row -> crisp verb labels (`Run probe`, `Edit`).
  - Middle-dot separator chains (`On . 8 chunks . 28ms`) -> separate columns/tabular cells.
  - Pulsing green dots (`animate-pulse`) on static labels -> static dot (animate only live streams).
  - Tracked uppercase eyebrows & pills above every headline -> sentence-case, answer-first headings.
  - Nested card-in-card boxes -> surface ladder (`whitespace -> hairline -> tinted well -> card`).
  - Decorative numbered sections (`01 / 02`), hype copy (`seamless`, `supercharge`, made-up stats) -> concrete product nouns & verb continuity (`Publish` -> `Published`).
  - Blurry hero glows, corner `<radialGradient>` orbs, hand-coded system-font `<svg>` hero cards, horizontal chip strips (`>= 4` pills), grain overlays, or scroll fade-up on every `Operate` block -> crisp typographic/hairline structure, authentic raster/product imagery, immediate render on `Operate`, and 1-2 intentional moments on `Persuade`/`Experience`.

---

## 6. Handling Optional User-Supplied References

Recast stands alone via [creative synthesis](./creative-synthesis.md) when no reference is supplied. When the user *does* share live URLs, local `.html` files, component catalogs, or screenshots:

1. **Mandatory Live Browser Inspection:** Render live URLs and `.html` files in a real browser (using the available browser tool or Playwright), capture screenshots, inspect computed typography/tokens and active CSS/JS animations, and check linked same-site showcase pages when relevant. Static HTML text misses real motion and layout proportions.
2. **Sanitize Exported HTML Before Rendering:** If a downloaded `.html` reference fails to render or compile because of injected preview/editor attributes (such as `data-*` attributes embedded inside TypeScript/JSX generics), sanitize a temporary copy outside the project before opening it in the browser.
3. **Role-Split Multi-Reference Synthesis:** Lock **1 Visual/Token Anchor** for palette, polarity, and typography so multiple references never blur into mud. Extract layout rhythm, scroll/hover choreography, or component mechanics from secondary references and re-skin them cleanly into the single locked token system.
4. **Engineering Hygiene Filter:** Preserve authentic visual signature while stripping bloated token dumps, CDN prototypes, `transition-all`, `hover:scale-` jitter, pure `#000`/`#FFF` glare, broken overflows, and fake static states. Always layer the full Phase 3 UX, accessibility, dark-mode legibility, and state floor on top -- and never copy proprietary brand names, copy, or unrequested features.

---

## 7. Working brief and design notes

Keep the brief in the conversation or the private revision during planning. After approval, merge relevant decisions into the project's `DESIGN.md` when appropriate, preserving unrelated decisions and recording why any old rule changed.

```markdown
# DESIGN.md

## Direction & Mode
- **Mode:** Operate | Persuade | Read | Experience
- **Depth:** redesign | polish
- **Product:** [What it does and for whom, 1 plain sentence.]
- **Material & Visual Anchor:** [Domain material metaphor + polarity + font pairing -- never bare adjectives.]
- **Spatial Archetype & Signature Artifact:** [Structural skeleton + 1 data-bound centerpiece + native primitive.]
- **Anti-Examples (Explicit Rejections):**
  1. NOT [previous discarded look / flat generic template].
  2. NOT [duplicate nav cards, redundant KPI strips, or 3-card arrow grids].
  3. NOT [unpaginated row dumps, shifting action columns, or washed-out dark muted copy].

## System, Frontend UX & Motion Locks
- **Depth & Surfaces:** Ground/Surface/`--panel` ladder via `color-mix(in oklab, ...)`; 3-layer OKLCH shadow ring (light) / +3-4% L ladder + hairline ring (dark, shadows OFF).
- **Spacing, Radii & Type:** 4px/8px grid; `R_inner = R_outer - pad`; `<= 2` fonts; fluid `clamp()` scale; high x-height body sans; dark muted `>= 4.5:1` AA; inverted active pills; `text-wrap: balance`; `tabular-nums`.
- **Icons:** [Single library + font-matched stroke; 0 repeated row icons; square `size="icon"` buttons.]
- **Frontend UX Floor:** Pagination (`?page=`), fixed-slot table actions (`<= 1px` drift), column sort (`aria-sort`), instant `[data-instant]` tooltips, accessible `ConfirmDialog` (reversible Undo toast only where backend supports it), `Cmd+K` palette.
- **Choreography:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; press `scale(0.96)` 150ms; enter 200-250ms / exit 150ms; origin from trigger; `startViewTransition` & fail-open scroll reveals; `0ms` on `100+/day` hotkeys.

## Semantic Tokens (Mapped to Project CSS Vars)
[Light + Dark OKLCH / color-mix parity table with numeric WCAG contrast floors >= 4.5:1 text / >= 3:1 UI]

## Product-Specific Deletions & Don'ts
- [3-5 concrete deletions and bans locked from Phase 1.]
```

---

*License & modifications: Original Recast prose is MIT-licensed ([`../LICENSE`](../LICENSE)). Modified/adapted elements from `heydamir/unslop` (CC-BY-4.0), `pbakaus/impeccable` (`Copyright 2025 Paul Bakaus`, Apache-2.0), `google-labs-code/design.md` (Apache-2.0), and credited MIT works retain their original licenses -- see [`../NOTICE.md`](../NOTICE.md) and [`../LICENSES/Apache-2.0.txt`](../LICENSES/Apache-2.0.txt).*
