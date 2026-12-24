# First-Principles Creative Synthesis

Load in **Phase 2 and Phase 3** whenever originating a visual direction, redesigning a product without external references, or elevating an interface beyond generic SaaS boxes. Everything here works standalone from product truth -- no external reference library or template pack required.

---

## 1. Domain Material & Atmospheric Color Synthesis

Start from the physical world of the product rather than default neutral-slate + blue:

| Domain Character | Material Metaphor | Ground & Surface | Inverted Chapter (`--panel`) | Accent Discipline |
|---|---|---|---|---|
| Hospitality, culture, editorial, portfolio | Warm rag paper & botanical ink | Soft warm paper (`L 94-97%`, warm hue) + cream raised cards | Deep forest or midnight indigo (`L 14-22%`) with warm off-white `--on-panel` | 1 warm signature accent (ochre, vermilion, amber) + optional muted secondary tint |
| Developer tools, infra, knowledge engines | Mineral steel or architectural hairline | Crisp light stone or slate-steel ground with 1px structural hairlines | Deep graphite/obsidian rim (`L 12-16%`) with crisp light ink | 1 surgical instrument hue (emerald, cobalt, lime) reserved for active state & focal signals |
| Trading, telemetry, real-time ops | Obsidian matte telemetry | Matte obsidian (`L 12-15%`) with +3-4% L surface ladder (no dark drop shadows) | 1 solid high-chroma focal card (dark ink on emerald/lime/amber) or inverted light mode parity | 1 focal accent + restrained semantic gain/loss colors |
| Consumer SaaS, commerce, studio | Daylight editorial canvas | Soft off-white canvas + pure white framed elevation cards | Deep ink band (`L 14-18%`) for proof/footer anchor | 1 brand hue on primary action & active markers |

**Mathematical Token Harmony (`color-mix`):**
Derive muted inks, hairlines, and soft surface wells directly from `--ink` and `--bg` (and `--on-panel` / `--panel` inside inverted sections) so every neutral carries the canvas temperature automatically:

```css
:root {
  --muted: color-mix(in oklab, var(--ink) 68%, var(--bg));
  --line: color-mix(in oklab, var(--ink) 14%, transparent);
  --soft: color-mix(in oklab, var(--ink) 5%, var(--bg));
  --panel-muted: color-mix(in oklab, var(--on-panel) 72%, var(--panel));
  --panel-line: color-mix(in oklab, var(--on-panel) 16%, transparent);
}
```

**Typography & Dark-Mode Optical Weight Law:**
- Pair **at most 2 primary families** (plus monospace only for numbers, code, timestamps, and IDs -- keep navigation tabs, section titles, and prose in proportional sans/display).
- Scale display typography fluidly with `clamp()` to establish unmistakable hierarchy: dramatic ratios (`1.5+`, e.g. `clamp(3rem, 1.5rem + 5vw, 6.25rem)`) for `Persuade`/`Experience`; crisp structured ratios (`1.125-1.333`, e.g. `clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem)`) for `Operate`.
- **Dark-mode optical legibility:** Choose generous x-height body sans (`Manrope`, `Switzer`, `IBM Plex Sans`, `Plus Jakarta Sans`, `Geist`, `Host Grotesk`). Avoid pairing thin geometric weights (`<= 400`) with `-webkit-font-smoothing: antialiased` on small (`<= 14px`) dark-mode copy. Keep dark subtitles `>= 14px`, labels/badges `>= 13px`, and every readable muted string `>= 4.5:1` WCAG AA.
- **High-contrast inverted active pills:** On segmented toggles, timeframe switchers, and topbar nav pills, invert the active pill cleanly (bright light fill + deep ink text in dark mode; deep ink fill + light text in light mode) so the selected state reads at a glance.

---

## 2. Six Asymmetric Structural Archetypes & Surface Cadence

Replace monotonous uniform card grids and rectangle-above-table stacks with a spatial skeleton chosen for the primary user task:

1. **Asymmetric Focal Split (`minmax(0, 7fr) minmax(0, 4fr)` or `1.5fr / 1fr`):** Give the hero centerpiece or primary workspace dominant width beside concise narrative, specs, or utility controls.
2. **Sticky Left Rail + Scrolling Index (`minmax(0, 4fr) minmax(0, 8fr)`):** Anchor overview metadata, filters, or section jump links in a sticky left column while detailed content, timelines, or evidence catalogs scroll beside it.
3. **Sticky Stacked Deck (`Experience` / `Persuade`):** Pin sequential flagship cards or tabbed folder plates with subtle top offsets and scroll sink-and-dim transitions so browsing feels tactile and physical.
4. **Alternating Surface Cadence:** Pace long vertical pages across contrasting surfaces -- *ground canvas -> deep inverted `--panel` chapter -> tinted `--soft` band -> carved dark footer* -- instead of six identical white bands in a row.
5. **12-Column Asymmetric Telemetry Bento (`Operate`):** Anchor 1 solid inverted focal KPI card (`4 cols`) beside the primary chart or workspace (`8 cols`), followed by asymmetric detail panes (`5 cols / 7 cols`).
6. **Master-Detail Split Workbench (`Operate`):** Keep the scannable list/table visible while clicking any row opens a live reader/inspector right beside it without losing filter or scroll context.

---

## 3. Inventing One Data-Bound Signature Artifact

Every redesigned experience earns **one unmistakable product centerpiece** synthesized from its real dataset or mental model -- never generic chrome decoration or fake placeholder widgets.

### Step A -- Map the Product's Core Model to a Visual Form

| Core Product Model | Native Signature Artifact Ideas |
|---|---|
| Relationships, memories, dependencies | Smart-anchored bundled Bezier network graph (proportional top/side anchors, size-scaled hubs, collision-culled haloed labels, hover dimming) |
| Time, traces, schedules, durations | Scrubbable waterfall trace timeline, pointer-draggable tick ruler with inertia and rolling tabular digits, or 4-state time/mode crossfade stage |
| Real-time metrics, telemetry, health | `devicePixelRatio` Canvas 2D peak/sparkline chart with hover crosshair readout, 5x7 dot-matrix LED numerals, rounded calendar heatmap, or 24-segment health strip |
| Case studies, portfolios, collections | Sticky stacked tabbed folder deck with per-item live interactive specimen or console tabs |
| Schema, imports, routing, pipelines | Interactive Bezier patchbay mapping source columns to target fields with smart auto-match |
| Editorial brand or manifesto | Kinetic variable-font or halftone canvas wordmark responding gently to pointer/scroll |

### Step B -- Pick the Lightest Native Rendering Primitive

Avoid pulling heavy charting or 3D libraries for bespoke centerpieces when native platform primitives produce sharper, lighter results:

- **Proportional CSS Micro-Widgets (`container-type: inline-size` + `cqw`):** Scale internal spacing, radii, tick marks, and typography relative to the card's own container width so widgets stay crisp inside any bento cell without breakpoint sprawl.
- **Inline SVG:** Use for self-drawing paths (`stroke-dasharray` / `stroke-dashoffset`), bundled Bezier ribbons, radial tick-arc gauges, and crisp diagrams.
- **Canvas 2D (`devicePixelRatio`-scaled):** Use for dense interactive visuals (100+ node networks, animated hover-scrub charts, dot-matrix numerals, halftone wordmarks). Always size backing stores by `Math.min(window.devicePixelRatio || 1, 2)` and pause off-screen loops via `IntersectionObserver` + `document.visibilityState`.
- **Direct-Manipulation Pointer Physics:** Wire `pointerdown` / `pointermove` / `pointerup` with `setPointerCapture` and damped lerp/velocity inertia for scrubbers, draggable rulers, and carousels -- always paired with `Arrow`/`Home`/`End`/`Escape` keyboard equivalents and clean instant/static fallback under `prefers-reduced-motion: reduce`.

---

## 4. Full-Spectrum Page Choreography & Reveal Safety

Layer page-level choreography intentionally on top of the micro-interaction floor in [craft recipes](./senior-craft-recipes.md):

- **State & Theme Morphs:** Use `document.startViewTransition` (feature-detected, graceful instant fallback) for filter rearrangements, route drills, and theme switches; keep `100+/day` `Operate` hotkeys and lateral tab switches at `0ms`.
- **Fail-Open Scroll Choreography:** Use CSS scroll-driven animations (`animation-timeline: view()`) or `IntersectionObserver` reveals so content **defaults visible** without JS and every element intersecting or above the viewport settles reliably to `opacity: 1` (never leave in-viewport headings or sections stuck at `opacity: 0`).
- **Tactile Storytelling Details (`Persuade` / `Experience`):** Choose 1-2 cohesive details that match the material metaphor -- animated marker-highlight headline sweep, rule-drawing dividers/accordions (`scaleX(0 -> 1)`), subtle circular stamp rotation, or tabular count-up on first entry.
- **Reduced Motion Contract:** Under `@media (prefers-reduced-motion: reduce)`, drop scroll transforms, parallax, particle loops, and staggers while keeping state clarity, opacity settles, and full interactive reach intact.

---

## 5. Self-Sufficiency Check

Before generating `r01` mockups or editing production code, verify all four generative locks are concrete in the working brief:
1. **Material & Polarity Lock:** Named material metaphor, Ground/Surface/`--panel`/Accent tokens in OKLCH or `color-mix(in oklab, ...)`, and verified AA dark/light optical legibility.
2. **Spatial Skeleton Lock:** Explicit structural archetype + surface cadence (no uniform 3-card filler grids or monotonous rectangle stacks).
3. **Signature Artifact Lock:** One bespoke centerpiece wired to real product data using CSS `cqw`, inline SVG, Canvas 2D, or direct-manipulation pointer physics.
4. **Choreography Lock:** Named page-level motion moments with fail-open reveals, keyboard parity, and reduced-motion behavior.

---

*License: Original Recast documentation is MIT-licensed ([`../LICENSE`](../LICENSE); see [`../NOTICE.md`](../NOTICE.md)).*
