# First-Principles Creative Synthesis

Load in **Phase 2 and Phase 3** whenever originating a visual direction, redesigning a product without external references, or creating any visual preview, mockup, or banner. Everything here stands alone from product truth -- no external template library or borrowed sibling repo required.

---

## 0. Originality, Medium Honesty & Subtractive Slop Kill Gate

Run this gate **before** adding a single surface, card, or graphic:

1. **Originality First (No Silent Sibling-Repo Borrowing):** Never copy artwork, palettes, or layouts from a sibling repo (such as another website or portfolio) unless the user asks to unify brands or selects a "Sync existing brand" option during the interview. Always originate at least one **genuinely standalone direction** native to the target deliverable's own domain and medium.
2. **Medium Honesty (Subtract Before You Add):** Fit craft to the actual medium instead of forcing SaaS dashboard widgets onto every surface:
   - **Web App (`Operate`):** task hierarchy, spatial workbenches, real data visualization, fast keyboard/mouse ergonomics.
   - **Editorial, Docs & Profile README (`Read` / static Markdown):** restraint, sharp typographic scale, generous whitespace, real assets, zero redundant tables or cards repeating native host UI (e.g. GitHub Pinned Repos).
   - **Static Raster Banners & OG Images:** compose HTML with bundled `.woff2` fonts + authentic or generated imagery, render at 2x Retina to WebP/PNG in a headless browser, and visually inspect the output. Reserve inline `<svg>` strictly for geometric icons, path wordmarks, hairlines, and data-driven charts -- never hand-code `<svg>` hero cards with generic OS system fonts. Hosts that accept only vector scenes follow [Vector-Only Hosts](#vector-only-hosts).
3. **5-Second "Generic AI Template" Kill List:** If **any** of these appear in a preview, inline visual, banner, or mockup, strip and rework BEFORE showing the user:
   - Blurry corner radial-gradient orb or neon glow behind a dark rounded box.
   - Floating handle/status pill paired with a tracked ALL-CAPS eyebrow (`CITY, ID . UTC+7`, `PUBLISHED ECOSYSTEM`).
   - Horizontal strip of 4+ tiny bordered tech/feature chip pills.
   - Nested card-in-card status/ecosystem/metrics box with colored dots or a pulsing static dot.
   - Hand-coded `<svg>` hero illustration (except on [vector-only hosts](#vector-only-hosts)), squiggle underline, fake static hub-and-spoke Bezier diagram, or `<svg>` headline using generic system fonts (`-apple-system`, `Segoe UI`, `Helvetica`, `Menlo`).
   - Saying the same inventory twice (e.g. inside a hero card AND a table below AND native host cards).

### Vector-Only Hosts

A hand-coded `<svg>` scene is allowed when the host accepts nothing else, such as an app theme limited to pure vector markup. Record the host rule that forces it. The rest of the Kill List still applies, and headlines stay out of the SVG.

**Character illustration**
- Start with the silhouette. Fill the character with one flat color and check that a viewer can still name it at its real size.
- Pick one light direction and shade every shape from it.
- Draw each part that reacts (eyes, mouth, ears, limbs, props) as its own shape or group, so a state can change it without redrawing the body.

**Reactive states**
- Draw idle, working, done, asking, and error, or the subset the host reports. Each needs its own pose, expression, or prop.
- Turn motion off and screenshot every state. If two look alike, change the drawing. Motion and color only reinforce a state.
- Place the reacting part where messages, inputs, and panels never cover it, at the narrowest and widest window. Mark it `data-must-see="<name>"` in the mockup so `dom-audit.mjs` reports it when it is hidden, shifted, or covered. Mark the character, not the whole scene, and drop the attribute at hand-off if the host rejects it.

---

## 1. Three Legitimate Visual Paths (Standalone, Zero Borrowing)

Break the LLM default slop attractor by committing cleanly to one of three authentic visual paths:

| Path | Best Fit | How to Execute Without Slop |
|---|---|---|
| **1. Typographic & Hairline Architecture** | Docs, READMEs, developer tools, editorial landings, clean consoles | Zero fake illustrations, zero glow, zero chip strips. Carry the entire screen with poster-scale bundled `.woff2` typography, generous negative space, crisp 1px structural rules/ledgers, and 1 disciplined accent. |
| **2. Live Product / Real-Data Specimen** | Dashboards, developer tools, portfolios showcasing software, SaaS | Foreground authentic product UI screenshots, real terminal/CLI output, or interactive CSS `cqw` / SVG / Canvas 2D visuals computed from real product data -- never hardcoded 4-box fake diagrams. |
| **3. Original Art-Directed Visual Asset** | Expressive landings, portfolios, editorial banners needing atmosphere | When no authentic in-repo artwork exists and the concept earns imagery, generate original art-directed visuals with an image generator or real photography and composite crisp `.woff2` typography over them (2x Retina WebP/PNG for static hosts; responsive `<picture>` + scrim for web apps). Never fake painterly or photographic depth with hand-coded `<svg>` gradients. |

---

## 2. Domain Material & Atmospheric Color Synthesis

Derive color systems from the physical world of the product rather than default neutral-slate + blue:

| Domain Character | Material Metaphor | Ground & Surface | Inverted Chapter (`--panel`) | Accent Discipline |
|---|---|---|---|---|
| Hospitality, culture, editorial, portfolio | Warm rag paper & botanical ink | Soft warm paper (`L 94-97%`, warm hue) + cream raised cards | Deep forest or midnight indigo (`L 14-22%`) with warm off-white `--on-panel` | 1 warm signature accent (ochre, vermilion, amber) + optional muted tint |
| Developer tools, infra, knowledge engines | Mineral steel or architectural hairline | Crisp light stone or slate-steel ground with 1px structural hairlines | Deep graphite/obsidian rim (`L 12-16%`) with crisp light ink | 1 surgical instrument hue (emerald, cobalt, lime) for active state & focal signals |
| Trading, telemetry, real-time ops | Obsidian matte telemetry | Matte obsidian (`L 12-15%`) with +3-4% L surface ladder (no dark drop shadows) | 1 solid high-chroma focal card (dark ink on emerald/lime/amber) or inverted light parity | 1 focal accent + restrained semantic gain/loss colors |
| Consumer SaaS, commerce, studio | Daylight editorial canvas | Soft off-white canvas + pure white framed elevation cards | Deep ink band (`L 14-18%`) for proof/footer anchor | 1 brand hue on primary action & active markers |

**Mathematical Token Harmony (`color-mix`):**
Derive muted inks, hairlines, and soft wells directly from `--ink` and `--bg` (and `--on-panel` / `--panel` inside inverted chapters) so every neutral shares the canvas temperature:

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
- Scale display typography fluidly with `clamp()`: dramatic ratios (`1.5+`, e.g. `clamp(3rem, 1.5rem + 5vw, 6.25rem)`) for `Persuade`/`Experience`; crisp structured ratios (`1.125-1.333`) for `Operate`.
- **Dark-mode optical legibility:** Choose generous x-height body sans (`Manrope`, `Switzer`, `IBM Plex Sans`, `Plus Jakarta Sans`, `Geist`, `Host Grotesk`). Avoid thin geometric weights (`<= 400`) paired with `-webkit-font-smoothing: antialiased` on small (`<= 14px`) dark copy. Keep dark subtitles `>= 14px`, labels/badges `>= 13px`, and every readable muted string `>= 4.5:1` WCAG AA.
- **High-contrast inverted active pills:** On segmented toggles, timeframe switchers, and topbar nav pills, invert the active pill cleanly (bright light fill + deep ink text in dark mode; deep ink fill + light text in light mode).

---

## 3. Six Asymmetric Structural Archetypes & Surface Cadence

Use only when the surface supports multi-column or multi-band layout (keep single-column `Read`/README docs linear and unboxed):

1. **Asymmetric Focal Split (`minmax(0, 7fr) minmax(0, 4fr)` or `1.5fr / 1fr`):** Give the primary artifact or workspace dominant width beside concise narrative or utility controls.
2. **Sticky Left Rail + Scrolling Index (`minmax(0, 4fr) minmax(0, 8fr)`):** Anchor metadata, filters, or section jumps in a sticky left rail while detailed content or catalogs scroll beside it.
3. **Sticky Stacked Deck (`Experience` / `Persuade`):** Pin sequential flagship cards or tabbed plates with subtle top offsets and scroll sink-and-dim choreography.
4. **Alternating Surface Cadence:** Pace vertical pages across contrasting surfaces -- ground canvas -> deep inverted `--panel` chapter -> tinted `--soft` band -> carved dark footer -- instead of repeated identical white bands.
5. **12-Column Asymmetric Telemetry Bento (`Operate`):** Anchor 1 solid inverted focal KPI card (`4 cols`) beside the primary chart/workspace (`8 cols`), followed by asymmetric detail panes (`5 cols / 7 cols`).
6. **Master-Detail Split Workbench (`Operate`):** Keep the scannable list/table visible while selecting a row opens a live reader/inspector right beside it without losing filter or scroll context.

---

## 4. Data-Bound Interactive Artifacts (When Real Data Exists)

Apply **only** when the product owns live datasets, real state, or interactive workflows (never invent decorative widgets on static editorial/README surfaces):

| Core Product Model | Native Artifact Primitives |
|---|---|
| Relationships, memories, dependencies | Bundled Bezier network graph computed from live nodes/edges (proportional anchors, size-scaled hubs, collision-culled haloed labels, hover dimming) |
| Time, traces, schedules, durations | Scrubbable waterfall trace timeline, pointer-draggable tick ruler with inertia and rolling tabular digits, or multi-state stage crossfade |
| Real-time metrics, telemetry, health | `devicePixelRatio` Canvas 2D peak/sparkline chart with hover crosshair, 5x7 dot-matrix LED numerals, rounded calendar heatmap, or 24-segment health strip |
| Case studies, portfolios, collections | Sticky stacked tabbed folder deck with live per-item specimens |
| Schema, imports, routing, pipelines | Interactive Bezier patchbay mapping real columns with auto-match |

**Lightest Native Rendering Primitives:**
- **Proportional CSS Micro-Widgets (`container-type: inline-size` + `cqw`):** Scale internal spacing, radii, and ticks relative to the card container without breakpoint sprawl.
- **Inline SVG:** Crisp self-drawing paths (`stroke-dasharray`/`stroke-dashoffset`), data-driven Bezier ribbons, radial tick gauges, and geometric diagrams.
- **Canvas 2D (`devicePixelRatio`-scaled):** Dense interactive visuals (100+ node networks, hover-scrub charts, dot-matrix numerals, halftone wordmarks). Cap DPR at `Math.min(window.devicePixelRatio || 1, 2)` and pause off-screen loops via `IntersectionObserver` + `document.visibilityState`.
- **Direct-Manipulation Pointer Physics:** Wire `pointerdown`/`pointermove`/`pointerup` with `setPointerCapture` and damped inertia, paired with `Arrow`/`Home`/`End`/`Escape` keyboard parity and reduced-motion fallbacks.

---

## 5. Choreography & Mandatory Render-and-Look Gate

- **Page Choreography:** Use `document.startViewTransition` (feature-detected) for filter morphs and theme switches; keep `100+/day` `Operate` hotkeys and lateral tab switches at `0ms`. Use fail-open CSS scroll-driven animations (`animation-timeline: view()`) or `IntersectionObserver` reveals so in-viewport content never stalls at `opacity: 0`. Drop transforms, parallax, particle loops, and staggers under `prefers-reduced-motion: reduce`.
- **Mandatory Render -> Vision Self-Critique Gate (ALL Visual Outputs):** Never present an HTML preview, inline visual, static banner, or `r01` mockup based on source code or file size alone. Always:
  1. Render it in a real browser/Chromium across target themes (Light & Dark) and viewports.
  2. Run `slop-scan.mjs` and `dom-audit.mjs` against the rendered preview to verify `0` Wave-2 pile-ups, `0` `svg-system-font-hero`, `0` `unloaded-webfonts`, `0` `low-contrast-text`, `0` `unloaded-css-image`, and `0` `stuck-hidden-reveal`.
  3. **Open the rendered PNG/WebP screenshot with your image viewer** and inspect it ruthlessly against the Section 0 Kill List. If anything reads like a generic AI template, delete the slop and re-render before showing the user.

---

*License: Original Recast documentation is MIT-licensed ([`../LICENSE`](../LICENSE); see [`../NOTICE.md`](../NOTICE.md)).*
