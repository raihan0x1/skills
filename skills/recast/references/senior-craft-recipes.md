# Senior Design Engineering & Frontend Craft Recipes

Load for the **Phase 2 polish plan and Phase 3 implementation** of `recast`. Implement these concrete recipes in the **Shared Primitive Owners** first so every screen inherits genuine senior UI/UX + Frontend Engineering craft automatically.

---

## 1. Motion Physics & High-Craft Micro-Interactions

### A. Frequency Gate (Every Animation Earns Its Existence)
| Frequency | Rule |
|---|---|
| `100+/day` (keyboard shortcuts, `Cmd+K` palette, lateral tab content swap) | **`0ms` instant.** Animation slows down daily muscle memory. |
| `Tens/day` (button press, row hover, filter clicks) | Press `scale(0.96)` in `150ms --ease-out`; hover color/surface `120-150ms` gated by `@media (hover: hover) and (pointer: fine)`. |
| `Occasional` (dropdowns, popovers, dialogs, drawers, toasts, icon swaps, checkboxes) | Enter `200-250ms` (modals/drawers up to `350-400ms`), **exit shorter** (`150ms`), interruptible CSS transitions or `bounce: 0` springs. |
| `Rare / first-run` (onboarding, empty reveal, milestone completion) | Stagger semantic chunks `30-50ms` (capped `<= 300ms` total); subtle anticipation, follow-through, natural arcs, or `bounce: 0.15` spring allowed. |

### B. Motion Tokens, Press Physics & Square Icon Button Variant
Never use `ease-in` on UI or `transition: all` or `hover:scale-102` on cards. Always include a dedicated **square `size="icon"` button** (`h-8 w-8 p-0`) so icon actions share identical geometry across table rows and toolbars.

```css
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}

.ui-btn {
  transition: transform 150ms var(--ease-out), background-color 140ms ease,
              border-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}
@media (prefers-reduced-motion: no-preference) {
  .ui-btn:not(:disabled):active { transform: scale(0.96); }
}
```

### C. Origin-Aware Interruptible Overlays, Drawers & Gestures
- **Never animate from `scale(0)`.** Start popovers/dropdowns at `scale(0.96); opacity: 0` and modals at `scale(0.98); opacity: 0`.
- **Origin from trigger:** Set `transform-origin` toward the trigger (`var(--popover-origin)` / `--radix-popper-transform-origin`); modals remain `center`.
- **Interruptible CSS transitions (`@starting-style` + `overlay` + `transition-behavior: allow-discrete`):** Reverses smoothly mid-flight if closed at 30%. Set `pointer-events: none` the instant close starts so clicks behind the overlay never get swallowed.
- **Swipe-to-dismiss sheets & rubber-banding:** Dismiss mobile sheets/drawers by distance threshold OR flick velocity (`Math.abs(distance) / elapsedMs > 0.11`), applying non-linear rubber-band resistance past drag edges and `overscroll-behavior: contain` inside overlays.
- **Expand same element / View Transitions API:** Use `document.startViewTransition` or React `<ViewTransition>` / Motion `layoutId` (unique per pair, never shared across unrelated rows) for shared-element continuity and hierarchical nav (`nav-forward` / `nav-back`), keeping lateral tabs instant or subtle fade.
- **Reveal with masks (`clip-path: inset()`):** Use `clip-path: inset(0 100% 0 0)` -> `inset(0 0 0 0)` for hold-to-confirm destructive fills, sliding active tab color overlays, or clean content mask reveals without extra layout cost.

### D. High-Craft Micro-Interactions Pack (Zero Dependency Bloat!)
1. **Icon crossfade with blur + self-drawing checkmark (`stroke-dashoffset`):** Stack icons in `[grid-area: 1/1]` (`inline-grid`) with `scale(0.3) opacity(0) blur(3px)` <-> `scale(1) opacity(1) blur(0)`. For Copy -> Copied or Checkbox check, animate the SVG check path via `stroke-dasharray: 24; stroke-dashoffset: 24 -> 0` (`220ms var(--ease-out)`).
2. **Pulse to confirm:** On save/copy/toggle confirmation, apply a single subtle 200ms scale settle (`1 -> 1.04 -> 1`) paired with a static label/icon change (never motion-only!).
3. **Input clear with dissolve:** Show an inline clear icon button inside search/filter inputs only when non-empty, transitioning opacity/blur cleanly (`140ms var(--ease-out)`) and returning focus to the input on click.
4. **Error state shake:** Single-shot horizontal nudge (`-4px -> 4px -> -2px -> 0`, `240ms`, never looping) on failed submit, preserving all typed input and focusing the first invalid field.
5. **Skeleton -> smooth reveal & organic shimmer:** Match skeleton bar height to full `line-height` (zero vertical jump), use a subtle linear gradient shimmer (never frantic opacity blinking), and crossfade settled content (`160ms var(--ease-out)`).
6. **Number pop-in & tabular stability:** Apply `font-variant-numeric: tabular-nums` to all figures; use subtle vertical pop-in (`translateY(4px) opacity(0) -> 0/1`, `180ms`) only on live metric updates (never blocking interaction).
7. **Custom instant tooltips (`[data-instant]`):** First hover waits `~350ms` to avoid noise; once one tooltip opens, moving to adjacent toolbar/row icons opens tooltips in **`0ms`** (`transition-duration: 0ms`) with crisp high-contrast styling -- replacing slow/ugly native `title="..."` tooltips.
8. **Stage the focus:** Dim non-active background cleanly via subtle scrim (`dialog::backdrop`) when modals/command palettes open; suppress all transitions on theme toggle via temporary `*{transition:none!important}` + `void document.body.offsetHeight` flush + double `requestAnimationFrame`.
9. **Scoped `prefers-reduced-motion`:** Under reduced motion, retain opacity/color state feedback (`80-100ms`) and drop translate, scale, blur, and stagger.

---

### E. Pick a response for a real state change

Treat the examples as a menu. Define trigger → pending → success or recovery → interruption → reduced-motion behavior. Keep meaning in text, focus and accessible state even when animation is disabled.

| Observed friction | Candidate response | Check in QA |
|---|---|---|
| A toggle, checkbox, radio, rating or slider gives no feedback | Change the state on the control. Try a subtle press and spring release or draw a check on success. | Repeated input reverses immediately. Keyboard state and label stay accurate. |
| Sending, copying, uploading or downloading feels stuck | Swap the label in place, show measured progress when available or an indeterminate status otherwise. | Show completion only after confirmation. Exercise failure, retry and duplicate input. |
| Loading a list shifts the layout | Reserve the final dimensions with skeletons or a local placeholder. Keep usable previous data while refreshing. | No jumping targets, fake counts or stale results after rapid searches. |
| Expanding search, a menu, a sheet, a preview or an accordion loses context | Expand from the trigger. Try an ease-out over 200–300 ms. Keep focus and dismissal predictable. | Reverse mid-transition and use Escape. Check narrow screens, safe areas and keyboard reach. |
| Switching tabs, grid/list, sorting or changing a chart hides what changed | Preserve the selected item and spatial origin. Try a stagger of up to 50 ms per item for a small reveal. | Never queue long cascades or delay repeated work. Check counts, focus and Back. |
| Drag, swipe or hover hides an action | Provide visible buttons and a keyboard path for reorder, dismiss and delete. | Undo must really reverse the action. Confirm irreversible steps. Test touch and pointer exit. |
| A form fails or saves twice | Preserve input and describe the error near its field. Use supported autofill, request guards and the existing idempotency contract where available. | Double-submit under slow network, retry safely and verify persistence. A disabled button alone cannot guarantee idempotency. |

Prefer a clear endpoint over decorative motion. Reserve exaggeration, anticipation, arcs, stagger, follow-through or a celebratory effect for a meaningful, infrequent event. Skip effects that delay, distract, blur content or break reduced-motion preferences. Use safe insets on edge controls, stable tabular numbers for changing metrics and balanced line breaks for headings where helpful.

## 2. Data-Heavy Frontend Engineering Patterns (Senior FE Craft Floor)

### A. Fixed-Slot Table Action Column (Zero Row-Shift Contract!)
**Root rule:** Every row in a data table must align identical action controls on the exact same vertical X-axis (`<= 1px` drift across all rows).
- Use a dedicated **square icon button (`size="icon"`, `h-8 w-8 p-0`)** for every icon-only row action.
- Lay out the Actions cell in a deterministic flex/grid slot sequence where every slot has a fixed width.
- **When a conditional action is already active (e.g., `is_default === true`), render its active/disabled visual state in the SAME square slot** (e.g., filled `IconStarFilled` disabled button with instant tooltip `"Current default"`), NEVER `null` and NEVER a guessed-width `<span>`!

```tsx
<div className="inline-flex items-center justify-end gap-1">
  <Button size="sm" variant="ghost" className="min-w-[74px]" onClick={() => onProbe(row.id)}>
    <IconPlugConnected size={14} stroke={1.75} aria-hidden="true" />
    <span>Probe</span>
  </Button>
  <Tooltip label={row.is_default ? "Current default" : "Set as default"}>
    <Button
      size="icon"
      variant="ghost"
      hitSlop="row"
      disabled={row.is_default}
      aria-label={row.is_default ? "Current default provider" : "Set as default"}
      onClick={() => !row.is_default && onSetDefault(row.id)}
      className={row.is_default ? "text-accent-text opacity-100 disabled:opacity-90" : ""}
    >
      {row.is_default ? <IconStarFilled size={15} aria-hidden="true" /> : <IconStar size={15} stroke={1.65} aria-hidden="true" />}
    </Button>
  </Tooltip>
  <Tooltip label="Edit">
    <Button size="icon" variant="ghost" hitSlop="row" aria-label="Edit" onClick={() => onEdit(row)}>
      <IconPencil size={15} stroke={1.65} aria-hidden="true" />
    </Button>
  </Tooltip>
  <Tooltip label="Delete">
    <Button size="icon" variant="ghost" hitSlop="row" aria-label="Delete" onClick={() => onDelete(row)}>
      <IconTrash size={15} stroke={1.65} className="text-bad-ink" aria-hidden="true" />
    </Button>
  </Tooltip>
</div>
```

### Single-Value Select (Forms, Filters & Tables)
- Discover and prefer the existing accessible design-system Select via a live caller; pass app surface, text and focus tokens into its portal. Keep menus for commands.
- If absent or unsuitable (e.g. mobile picker), use a labeled native `<select>` fallback (no blanket ban, new dependency, or custom listbox) and verify closed and open on target OS.
- Preserve names, values, handlers, validation, disabled and form-reset behavior.

### B. Pagination, Sorting & Stale-While-Revalidate Contract
- **No silent truncation or mini-table chrome:** Wire pagination (`total > pageSize` or `> 10` rows; never silent `page_size: 100`) and hide the footer when `<= 10` rows fit one page (1-line count).
- **Shared `<TablePagination />`:** Share one footer across routes (`Showing 1-20 of 60`, `10/20/50`, Prev/Next, `?page=&pageSize=`, `page=1` on filter/search). Align heights, baselines, disabled states and wrapping; label Rows per page with widest value, 8px gap and chevron slot.
- **Rows picker:** Use the project Select for Rows when suitable, with the native fallback above; keep numeric page sizes if it emits strings. Widening a trigger only fixes spacing, not dark-OS popup contrast in a light app.
- **SWR, sort, tabs & nulls:** `placeholderData: keepPreviousData` + inline `updating`; `aria-sort` headers + `200-300ms` debounced search; counts on all filter tabs or none (never binary toggles); `text-muted` nulls (never `text-cool-ink`).

### C. Accessible Confirmations, Reversible Undo Toasts, Prefetch & Command Menu
- **Toast & Reversible Undo:** Provide a non-blocking `ToastProvider` (bottom-right, interruptible, `role="status"`). Keep accessible `ConfirmDialog` + server-confirmed feedback for payments, approvals, irreversible destruction, or ops without backend undo (never strip required confirmation or fake optimistic success). Use optimistic `onMutate` rollback + `5-6s` Undo toast ONLY when genuinely reversible and backend-supported.
- **Command Menu (`Cmd+K` / `Ctrl+K`) & `?` Shortcuts Help:** For `Operate` apps with `>= 4` routes, add a `0ms`-open Command Menu for instant route jump, scope switch, and primary actions, paired with subtle keycap hints.
- **Prefetch on hover/focus intent:** Prefetch route data or inspector details on pointer-enter / focus (`queryClient.prefetchQuery`) so clicks feel instantaneous (`< 400ms` Doherty threshold).
- **BlurHash / LQIP & Predictive Back:** Give image-bearing cards explicit `aspect-ratio` + BlurHash/LQIP placeholder (`outline: 1px solid var(--image-outline); outline-offset: -1px;`); preserve filter/tab/page/drawer state in URL search params so browser back/forward restores exact context.
- **Amazon Safe Triangle:** For hover-opened nested submenus, implement a triangular mouse-corridor guard (or click-to-open) so diagonal cursor paths never collapse the menu.

### D. Senior Frontend State, Async & Logic Floor (Non-Negotiable -- Even With External Design References!)
- **Async Race-Condition Guard:** Rapid typing, filter clicks, or tab switches must never let an older slow response overwrite a newer result. Pass `AbortController` signals (or keyed TanStack Query / monotonic request-id guards) on every async search/filter/detail fetch.
- **Form Validation Timing ("Reward Early, Punish Late"):** Never show red validation errors on the user first keystroke. Validate on `blur` or `submit`, then clear errors live on `change` once touched; warn cleanly before discarding dirty unsaved edits on modal close or route leave; preserve all typed input on network failure with an inline retry action.
- **Three-Way Data States (Never Conflate Them):** Explicitly separate **(1) True Empty** (0 records -> helpful first-action CTA), **(2) Filtered Zero-Match** (`"No matches for '...'"` + 1-click `"Clear filters"` button), and **(3) Fetch Error** (inline retry banner that preserves previously loaded rows when available).
- **Accessible Focus Trap & Trigger Restoration:** Every modal, drawer, and command menu must move focus cleanly on open, trap `Tab`/`Shift+Tab`, close on `Escape`, restore focus to the exact trigger button on close, and prevent background scroll jump (`scrollbar-gutter: stable`).
- **Per-Row Mutation Isolation & URL Truth:** Lock/spin ONLY the specific mutated row (`pendingRowIds.has(row.id)`) rather than freezing the entire table; keep shareable filter/tab/sort/page state in URL search params so refresh and browser Back/Forward always restore exact state.
- **Render Performance & Stable Keys:** Use stable domain IDs as list keys (never array index on sortable/filterable rows), memoize derived sort/filter transforms (`useMemo`), virtualize unbounded non-paginated feeds (`>200` visible rows), and lazy-load heavy below-the-fold charts or code editors.

---

## 3. Surfaces, Optical Geometry, OKLCH Parity & Invisible Web Ergonomics

- **Concentric radii & progressive squircles:** `R_inner = max(4px, R_outer - padding - borderWidth)`. Enhance flagship cards/buttons progressively with `corner-shape: squircle`.
- **3-Layer OKLCH micro-shadow ring (light) & hairline ring (dark):** Keep `border: 1px solid transparent` so `forced-colors` stays visible:
  ```css
  :root {
    --shadow-surface:
      0 0 0 1px oklch(0 0 0 / 0.06),
      0 1px 2px -1px oklch(0 0 0 / 0.06),
      0 2px 4px 0 oklch(0 0 0 / 0.04);
  }
  .dark { --shadow-surface: 0 0 0 1px oklch(1 0 0 / 0.08); }
  ```
- **OKLCH Dark Parity & Inverted Stages:** Canvas `L 12-18%`, text `L 92-96%`, elevation `+3-4% L`, shadows OFF on dark, accent chroma `-0.02..-0.04` / lightness `+5-10%`, WCAG `>= 4.5:1` text & `>= 3:1` controls in both themes, `color-scheme: light | dark`. Inside inverted dark hero/stage cards (`--stage`/`--hero`), scope explicit `on-stage` text, button, and badge colors (`>= 4.5:1` / `>= 3:1`) -- never inherit dark-on-dark ink or light-mode pastels.
- **Optical alignment & Anti-Slop Icons:** Subtract 50-80% of decorative icons (`0` repeated table row icons, `0` tinted icon tiles, `0` AI cliche icons). Match stroke to font (`400 -> 1.5px`, `500-600 -> 2px`), keep 1 library, give text+icon buttons `-2px` padding on the icon side (`ps-3.5 pe-3`), nudge play triangles `translateX(1-2px)`.
- **Hit-Slop (Buttons, Clear Icons & Nav Links):** Guarantee effective hit-box `>= 24px` desktop and `>= 40-44px` mobile via padding (`min-h-7 px-2` / `min-h-10`) or `::after` hit-slop (`44x44px`, or `34x44px` on tight row icons) on `<button>`, header/nav anchor links, and clear buttons (never `<input>`). Never clip topbar buttons with ellipsis; set `pointer-events: none` + `aria-hidden="true"` on decorative overlays.
- **Zero-CLS Buttons & Tabs:** Stack button labels (`Save` / `Saving...`) in `display: inline-grid; > * { grid-area: 1/1; }` with `invisible` inactive states; reserve bold tab width with hidden `::after { content: attr(data-text); font-weight: 600; height: 0; visibility: hidden; }`; set `scrollbar-gutter: stable` where view heights vary.
- **Typography, Forms & Tailwind v4 Hygiene:** `text-wrap: balance` (headings) & `pretty` (body); `tabular-nums`; `max-width: 65-75ch` prose; `Intl.*` formatting; double-submit lock + idempotency key; never clear inputs on error; `autocomplete="one-time-code"` on OTP; `spellCheck={false}` on emails/IDs; never block `onPaste`; `touch-action: manipulation`; `16px` mobile inputs (`text-base sm:text-sm`); CSS safe-area-inset padding (`padding-bottom: env(safe-area-inset-bottom)`) + `scroll-padding-block-start`; Tailwind v4 resets strictly inside `@layer base`; `overflow-x: clip` (never `100vw`); `100dvh`/`100svh` (never `100vh`); `min-w-0` + `minmax(0, 1fr)` + `shrink-0`; bounded scrollable modals (`max-w-[calc(100vw-2rem)] max-h-[85dvh] flex flex-col`, `min-h-0 flex-1 overflow-y-auto overscroll-contain`).

*License & third-party MIT notices: see [`../LICENSE`](../LICENSE) and [`../NOTICE.md`](../NOTICE.md).*
