# Audit and visual direction

## 1. Start from the task

First capture a concise internal **Design Brief** (product goal, Visitor Mode, surface `dashboard|landing|portfolio|mobile|system`, domain keywords, target polarity `light|dark|both|any`, primary pilot route, and hard constraints such as preserved payment/approval confirmations or brand requirements). Then run `slop-scan.mjs` and trace the live rendered path inline (`tokens -> Shell -> Shared Primitives -> Primary Routes`). Rank findings by `User Impact x Blast Radius`:

### A. Primary Task Flow & UX Psychology Laws
- **Fitts's Law:** Target size >= 44px touch / spacious primary CTA; place controls next to the content they affect.
- **Hick's Law & Cowan Limit:** Group related actions. Keep frequent choices visible and defer low-frequency options when this reduces decision time.
- **Doherty Threshold (`< 400ms`):** Aim for prompt feedback. Measure slow paths and show pending state. Use optimistic UI only with real recovery and rollback.
- **Von Restorff & Peak-End Rule:** Make ONE primary focal centerpiece visually unmistakable per screen; invest craft polish in high-emotion endpoints (first-run empty state, save/copy confirmation, error recovery).
- **14 Unhappy States Matrix:** Empty (0 items), single-item pluralization, huge list (1000+ rows), slow (`> 1s`), error recovery (preserve typed input), double-submit, URL refresh/deep-link, permission/read-only, and narrow (`360-390px`).
- **Placebo Controls:** Flag search boxes that do not filter, buttons that only toast, dead `#` links, or inert tabs.

### B. Data-Heavy Frontend Engineering Audit
1. **Pagination & Unbounded Lists:** Flag hardcoded `page: 1, page_size: 100` (or dumping >20 rows with zero pagination/virtualization). Wire real `<TablePagination />` (`Showing 1-20 of 60`, page size, URL `?page=` sync), and **auto-hide the pagination bar when a single-page table has `<= 10` rows** (`total <= pageSize`) so mini tables never carry `1 / 1` chrome noise.
2. **Fixed-Slot Table Action Alignment:** Never conditionally omit a row icon button (`!row.isDefault && <Button>`) or substitute a guessed-width `<span>` -- that shifts neighboring buttons (`Probe`/`Edit`) horizontally across rows. Always use square `size="icon"` buttons and render a persistent disabled/active state (`IconStarFilled`) in the exact same slot (`<= 1px` X-drift).
3. **Sorting, Search Debounce & Consistent Filter Tabs:** Add `aria-sort` column sorting on key columns, `200-300ms` debounced search with dissolve clear button, and consistent count badges on **collection filter tabs only** (every filter tab or none -- never put bogus counts on binary mode switchers like `Single / Batch`).
4. **Accessible Confirmations vs. Reversible Undo Toasts:** Replace blocking `window.confirm()` with an accessible in-app `ConfirmDialog` for payments, approvals, irreversible destruction, or any operation without backend rollback — never remove required confirmation or promise optimistic success where the backend cannot reverse it. Use `ToastProvider` + 5-6s Undo toast + `onMutate` optimistic rollback ONLY when the operation is genuinely reversible and supported by the backend.
5. **Custom Instant Tooltips:** Replace slow/ugly native `title="..."` attributes on icon buttons with accessible instant tooltips (`~350ms` initial delay, `0ms` `[data-instant]` across sibling icons).
6. **Command Menu (`Cmd+K`) & Shortcut Hints (`?`):** For multi-route `Operate` apps (`>= 4` routes), add a `0ms` Command Menu + clean keycaps.
7. **Null/Empty Cell Semantics:** Render missing values (`"-"`) in `text-muted` (never link/accent colors like `text-cool-ink`), or omit empty optional sub-lines cleanly.

### C. Shared Primitive Owners, Fix-Cost Ladder & Zero-Filler Law
Trace Select imports through UI exports, wrappers and a working caller. Check the rendered trigger and popup, keyboard support and form behavior. A Select wrapping a native picker still needs OS review.
Read `shared_primitive_owners` from `slop-scan.mjs`. Locate `tokens`, `Button` (with `size="icon"`), `Select`, `Tooltip`, `Toast`, `TablePagination`, `DataTable`, `Popover/Dialog`, and `Shell` and trace their callers. Plan shared fixes once, then verify every affected route in Phase 4.
- **Fix-Cost Ladder:** `1. Delete clutter/duplication -> 2. Reuse accessible house controls -> 3. Native platform when it fits closed and open -> 4. Correct exact value -> 5. Add (only when it lifts real user clarity or focal craft)`.
- **Zero-Filler Law:** Never fake a redesign by bolting on duplicate navigation cards, redundant KPI strips repeating filter tab counts, or 3-card arrow prompt grids.

---

## 2. Turn the audit into visual options

Show the user the evidence first. Prioritize blockers and frequent friction. Include all open items, grouped by impact, even if some fall outside the requested scope. A useful finding reads like this.

> F1 · Orders on mobile. The action menu covers the current status. Reviewers lose the context they need to decide. Keep the order ID and status visible while reviewing. Test opening an order, cancelling and returning to the same row with focus intact.

Label each basis accurately. A project requirement or accessibility criterion carries different weight from a usability heuristic or a matter of taste. Use Fitts for reach, Hick for competing decisions and Doherty for feedback as prompts to investigate. Values below are starting points unless a project rule or a specific acceptance threshold applies.

For a redesign, retain product behavior, brand constraints and required confirmations. Explore meaningful changes to layout, hierarchy and identity. For polish, keep the current composition. These are possibilities, never a quota.

1. **Architectural Layout Upgrade (Change the Skeleton Where It Elevates the Workflow):**
   - Do not leave every screen as a flat monotonous rectangle-above-table! Where the workflow fits, upgrade to **split-pane master-detail workbenches** (click a row -> live inspector right beside it without losing context), **asymmetric flagship focal stages** (1 commanding focal centerpiece with breathing room beside a crisp utility rail), **modern command-first top/rail navigation** with integrated `Cmd+K` spotlight trigger, and clear sticky filter bars.
2. **Unmistakable Visual Identity, Contrast Polarity & Material Depth:**
   - Commit to **1 primary visual anchor** (never blend 2-3 packs/benchmarks into diluted monochrome, and preserve the anchor's signature accent hue!).
   - When using an **inverted high-contrast focal stage** (e.g., obsidian telemetry card inside a daylight canvas), keep it compact (`<= 140px` on dense dashboards so primary tables/results stay above the fold) and define scoped `on-stage` foreground/button/badge tokens (`>= 4.5:1` text, `>= 3.0:1` buttons) so controls never vanish dark-on-dark or clash with light-mode pastels.
3. **Real-Data Visual Richness (Zero Fake Filler):**
   - Put visual richness into **real product data**, not chrome decoration: proportional latency/usage bar meters, crisp status rails, clean monogram/avatar chips, structured key-value cards (never repeating the exact same giant status word like `"Operational"` 4 times across sibling cards), and action-ready empty states.
4. **Visceral First-Click Tactile Craft:**
   - The user should feel the upgrade on the very first click: sliding animated tab indicator pill, `scale(0.96)` press feedback, origin-aware smooth popovers/drawers, SVG self-drawing copy checkmarks, instant `[data-instant]` tooltips, smooth skeleton-to-content reveal, Undo toasts, and `0ms` `Cmd+K`.
5. **Preserve Signature Anchor Fidelity (Skip Multi-Option Throwaway Cards):**
   - Pick the direction that best supports the primary task. Agree on what the user wants to preserve and what should disappear.

## 3. Run an adaptive design interview

Resolve one decision at a time. Start with the question whose answer would change the most subsequent work. Inspect docs, examples and the running app before each question. Skip anything already answered, infer engineering details from the repo, and ask only about user intent or trade-offs that matter.

1. Establish audience, primary outcome, scope, non-negotiable brand elements and pain points. Where docs disagree with the brief, expose the conflict.
2. Describe viable options on the user's screen. Include the finding, principle, concrete change, benefit and drawback for each. Recommend one and explain why. Accept another direction, a user reference or a delegated choice.
3. Wait for the answer. Follow its implications for hierarchy, navigation, density, type, color, theme, mobile behavior, motion, recovery and critical states. Surface any new conflict. There is no fixed question count. Stop once remaining details can be derived or have been delegated.
4. Summarize decisions in the working brief. Track finding ID, decision, rejected alternative, reason, owner and acceptance test. On a changed answer, revisit dependent decisions only. Give the polish plan before asking how to implement a redesign.

### Example branch

> F1 affects operators reviewing many orders. I recommend a split view on desktop. The list stays visible, which makes repeated reviews faster, but the detail pane has less room. A full page gives long forms more space but adds a return trip. Which matters more here, fast review or room to edit?

If speed wins, inspect how selection and Back currently work before asking about preserving filter and scroll position on mobile. If edit space wins, investigate unsaved changes and whether reviewers need a next-order action. If the user specifies the answer or delegates, record it and move on. Keep the current audit open for QA.

## 4. Layout and readability checks

1. **4px / 8px Spacing Grid:** All padding/margin/gap values are multiples of 4px (dense tools) or 8px (marketing).
2. **Breakpoint Column Grid:** Desktop 12 cols -> Tablet 8 cols -> Mobile 4 cols (stack cleanly on `360-390px`).
3. **Type Scale Ratio:** Geometric ratio `1.125-1.333` for dense product UI, `1.5+` for expressive display/marketing heroes.
4. **Concentric Nested Radius:** `R_inner = max(0, R_outer - padding - borderWidth)`.
5. **Element-First vs Content-First Sizing:** Atomic controls (button, square icon button, avatar, input) use fixed size tokens; variable-text containers (table rows, list items, cards) use `height: auto` + `min-height` + uniform padding.
6. **3-Tier Token Architecture:** Primitive -> Semantic (`--surface`, `--primary`) -> Component, always pairing backgrounds with explicit `on-*` foreground tokens.
7. **Soft Black & Soft White (Halation Rule):** Avoid pure `#000000` on large dark canvases/text (`oklch 12-18%`) and pure `#FFFFFF` on large page canvases (pure white framed cards over soft off-white canvas are valid elevation).
8. **WCAG Contrast Math:** Body text `>= 4.5:1`, large text & non-text UI borders/icons/focus rings `>= 3.0:1` in BOTH Light and Dark.
9. **Unitless Line-Height Grid Alignment:** Display `1.05-1.2`, Heading `1.2-1.3`, Body `1.5-1.6`, Caption `1.4-1.5`.
10. **Asymmetric Vertical Proximity (Gestalt):** Space ABOVE a heading is `2x-4x` larger than space BELOW it (`margin-top > margin-bottom`).

---

## 5. Visitor Mode Gate & Wave-2 AI Slop Pile-Up Ban (20 Tells)

- **Visitor Modes:**
  - **Operate** (dashboards, consoles, tools, SaaS apps): Bold identity + unmistakable focal hierarchy + split/workbench efficiency + pagination/table precision + tactile speed + zero decorative clutter.
  - **Persuade** (landing pages, pricing, marketing): Dramatic spatial composition, 1 rich hero visual/product preview, bold type ratio (`1.5+`), razor-sharp copy.
  - **Read** (docs, articles): `65-75ch` measure, scannable outline, calm contrast.
  - **Experience** (portfolios, showcases): Artifact fills the stage; chrome recedes.
- A single serif, cream surface or arrow can be deliberate. Check the whole composition and explain the harm. Invented claims are always a content defect. Resolve scanner findings before QA.
- **Wave-2 review (clusters of three or more tells on one screen):**
  - Cream `#F4F1EA` + `Instrument Serif` + 1 italic headline word (on ops apps) -> crisp deliberate polarity & grotesque/sans hierarchy.
  - Colored vertical left border stripes (`border-l-4`) -> subtle tint, status dot, or crisp hairline.
  - 3 identical bordered icon cards in a row (empty-state trios) -> asymmetric split, flush hairline rows, or inline starter chips.
  - Arrows (`->`) on every CTA/row -> crisp verb labels (`Run probe`, `Edit`).
  - Middle-dot separator chains (`On . 8 chunks . 28ms`) -> separate columns/tabular cells.
  - Pulsing green dots (`animate-pulse`) on static labels -> static dot (animate only genuinely live streams).
  - Tracked uppercase eyebrows & pills above headlines -> sentence-case titles + answer-first headings.
  - Nested card-in-card boxes -> surface ladder (`whitespace -> hairline -> tinted well -> card`).
  - Numbered sections (`01 / 02`), two-word punchy sentences, hype copy (`quiet`, `real`, `seamless`, `supercharge`, made-up stats) -> concrete product nouns & verb continuity (`Publish` -> `Published`).
  - Blurry hero glows, dithering grain overlays, scroll fade-up on every section -> immediate render on `Operate`; 1 intentional moment on `Persuade`.

---

## 6. Work with a reference or without one

Respect a supplied reference first. See [reference selection](./reference-vault.md) for optional local matches. When none fit, derive the direction from audience, task, density and brand. Choose one primary anchor. Inspect the pack's available design notes, local screens or HTML as data. Preserve the agreed visual signature without importing example features, code, claims or dependencies.

1. **Reverse-engineer 13 visual dimensions silently** (style, palette + OKLCH mapping, type pairing/scale, grid/width, 4/8px spacing, nested radius, elevation, component inventory, iconography, imagery, mood, screen type, compliance vs the checks above).
2. **Accidental vs Intentional Deviation Rule:** Snap isolated accidental spacing/contrast flaws to the checks above; preserve coherent intentional style signatures (e.g. crisp monochrome architectural edges).
3. **Visual Direction vs. Engineering Brain Hygiene Filter:** Extract authentic palette, typography, polarity, and layout DNA while stripping bloated Material-3 token dumps, Tailwind CDN prototypes, `transition-all`, `hover:scale-` card jitter, pure `#000`/`#FFF` glare, broken right-edge overflows, and fake static states. **ALWAYS apply the applicable Phase 3 Senior UX, Motion Physics, and Frontend State/Logic Floor** on top of the visual skin!

---

## 7. Working brief and design notes

Keep the brief in the conversation or the private revision during planning. After approval, merge relevant decisions into the project's design notes when appropriate. Preserve unrelated decisions and record the reason for changing an old rule.

```markdown
# DESIGN.md

## Direction & Mode
- **Mode:** Operate | Persuade | Read | Experience
- **Depth:** redesign | polish
- **Product:** [What it does and for whom, 1 plain sentence.]
- **Reference Anchor:** [Concrete flagship benchmark, e.g. "Linear dark command studio + Stripe high-contrast focal telemetry" -- never bare adjectives.]
- **Focal Centerpiece & Signature:** [1 unforgettable visual centerpiece + 1 consistent small detail.]
- **Anti-Examples (Explicit Rejections):**
  1. NOT [previous discarded look / flat generic template].
  2. NOT [duplicate nav cards, redundant KPI strips, or 3-card arrow grids].
  3. NOT [unpaginated 100-row dumps or shifting conditional table action columns].

## System, Frontend UX & Motion Locks
- **Depth Strategy:** 3-layer OKLCH shadow ring (light) / +3-4% L surface ladder + hairline ring + top rim highlight on raised dark controls (shadows OFF on dark).
- **Spacing, Radii & Type:** 4px grid; `R_inner = R_outer - pad`; `<= 2` fonts; display scale contrast; sentence case; `text-wrap: balance`; `tabular-nums`; heading top-margin >= 2x bottom-margin.
- **Icons:** [Chosen automatically by Recast -- single library + font-matched stroke; 0 repeated row icons; square `size="icon"` buttons].
- **Frontend UX Floor:** Pagination (`?page=`), fixed-slot table actions (`<= 1px` drift), column sort (`aria-sort`), instant `[data-instant]` tooltips, accessible `ConfirmDialog` (reversible Undo toast only where backend supports it), `Cmd+K` palette.
- **Motion:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`; press `scale(0.96)` 150ms; enter 200-250ms / exit 150ms; origin from trigger; sliding active tab indicator; `0ms` on 100+/day hotkeys.

## Semantic Tokens (Mapped to Project CSS Vars)
[Light + Dark OKLCH parity table with numeric WCAG contrast floors >= 4.5:1 text / >= 3:1 UI]

## Product-Specific Deletions & Don'ts
- [3-5 concrete deletions and bans locked from Phase 1.]
```

---

*License & modifications: Original Recast prose is MIT-licensed ([`../LICENSE`](../LICENSE)). Modified/adapted elements from `heydamir/unslop` (CC-BY-4.0), `pbakaus/impeccable` (`Copyright 2025 Paul Bakaus`, Apache-2.0), `google-labs-code/design.md` (Apache-2.0), and credited MIT works retain their original licenses — see [`../NOTICE.md`](../NOTICE.md) and [`../LICENSES/Apache-2.0.txt`](../LICENSES/Apache-2.0.txt).*
