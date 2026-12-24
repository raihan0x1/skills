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
Use custom easing curves instead of `ease-in`, name exact transitioned properties instead of `transition: all`, and keep cards free of `hover:scale-*` jitter. Include a dedicated **square `size="icon"` button** (`h-8 w-8 p-0`) so icon actions share identical geometry across table rows and toolbars.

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
- **Start overlays near final scale:** Start popovers/dropdowns at `scale(0.96); opacity: 0` and modals at `scale(0.98); opacity: 0` (never from `scale(0)`).
- **Origin from trigger:** Set `transform-origin` toward the trigger (`var(--popover-origin)` / `--radix-popper-transform-origin`); modals remain `center`.
- **Interruptible CSS transitions (`@starting-style` + `overlay` + `transition-behavior: allow-discrete`):** Reverses smoothly mid-flight if closed at 30%. Set `pointer-events: none` the instant close starts so clicks behind the overlay succeed immediately.
- **Swipe-to-dismiss sheets & rubber-banding:** Dismiss mobile sheets/drawers by distance threshold OR flick velocity (`Math.abs(distance) / elapsedMs > 0.11`), applying non-linear rubber-band resistance past drag edges and `overscroll-behavior: contain` inside overlays.
- **Shared-element & mask transitions:** Use `document.startViewTransition` (or React `<ViewTransition>` / unique Motion `layoutId`) for hierarchical navigation and filter morphs; use `clip-path: inset(0 100% 0 0)` -> `inset(0 0 0 0)` for hold-to-confirm fills, sliding active tab overlays, or crisp mask reveals.

### D. High-Craft Micro-Interactions Pack (Zero Dependency Bloat)
1. **Icon crossfade with blur + self-drawing checkmark (`stroke-dashoffset`):** Stack icons in `[grid-area: 1/1]` (`inline-grid`) with `scale(0.3) opacity(0) blur(3px)` <-> `scale(1) opacity(1) blur(0)`. Animate Copy -> Copied or Checkbox check paths via `stroke-dasharray: 24; stroke-dashoffset: 24 -> 0` (`220ms var(--ease-out)`).
2. **Pulse to confirm:** On save/copy/toggle confirmation, pair a single subtle 200ms scale settle (`1 -> 1.04 -> 1`) with a static label/icon change (never motion-only).
3. **Input clear with dissolve:** Show an inline clear icon button inside search/filter inputs only when non-empty (`140ms var(--ease-out)`), returning focus to the input on click.
4. **Error state shake:** Single-shot horizontal nudge (`-4px -> 4px -> -2px -> 0`, `240ms`, non-looping) on failed submit while preserving all typed input and focusing the first invalid field.
5. **Skeleton -> smooth reveal & organic shimmer:** Match skeleton bar height to full `line-height` (zero vertical jump), use subtle gradient shimmer, and crossfade settled content (`160ms var(--ease-out)`).
6. **Number pop-in & tabular stability:** Apply `font-variant-numeric: tabular-nums` to all figures; use subtle vertical pop-in (`translateY(4px) opacity(0) -> 0/1`, `180ms`) on live updates without blocking input.
7. **Custom instant tooltips (`[data-instant]`):** First hover waits `~350ms`; once open, moving to adjacent toolbar/row icons opens tooltips in **`0ms`** (`transition-duration: 0ms`) with crisp high-contrast styling -- replacing slow native `title="..."` tooltips.
8. **Stage the focus & flush theme toggles:** Dim background via subtle `dialog::backdrop` scrim when modals/command palettes open; suppress transitions during theme toggles via temporary `*{transition:none!important}` + `void document.body.offsetHeight` flush + double `requestAnimationFrame`.
9. **Scoped `prefers-reduced-motion`:** Retain `80-100ms` opacity/color state feedback while dropping translate, scale, blur, and stagger.

---

### E. Pick a response for a real state change

Define `trigger -> pending -> success or recovery -> interruption -> reduced-motion` behavior. Keep meaning in text, focus, and accessible state even when animation is disabled.

| Observed friction | Candidate response | Check in QA |
|---|---|---|
| A toggle, checkbox, radio, rating, or slider gives no feedback | Change control state immediately; pair subtle press/spring settle or drawn check on success. | Repeated input reverses immediately. Keyboard state and label stay accurate. |
| Sending, copying, uploading, or downloading feels stuck | Swap the label in place (`inline-grid`), show measured progress or indeterminate status. | Show completion only after confirmation. Exercise failure, retry, and duplicate input. |
| Loading a list shifts the layout | Reserve final dimensions with skeletons or local placeholder; keep usable previous data while refreshing. | No jumping targets, fake counts, or stale results after rapid searches. |
| Expanding search, menu, sheet, preview, or accordion loses context | Expand from trigger with ease-out over `200-300ms`; keep focus and dismissal predictable. | Reverse mid-transition and use Escape. Check narrow screens, safe areas, and keyboard reach. |
| Switching tabs, grid/list, sorting, or changing a chart hides what changed | Preserve selected item and spatial origin; cap small reveal stagger at `<= 50ms`/item. | Never queue long cascades or delay repeated work. Check counts, focus, and Back. |
| Drag, swipe, or hover hides an action | Provide visible buttons and a keyboard path for reorder, dismiss, and delete. | Undo genuinely reverses the action. Confirm irreversible steps. Test touch and pointer exit. |
| A form fails or saves twice | Preserve input and describe error near its field; use autofill, request guards, and idempotency contract. | Double-submit under slow network, retry safely, and verify persistence. |

---

## 2. Data-Heavy Frontend Engineering Patterns (Senior FE Craft Floor)

### A. Fixed-Slot Table Action Column (Zero Row-Shift Contract)
Every row in a data table must align identical action controls on the exact same vertical X-axis (`<= 1px` drift across all rows):
- Use a dedicated **square icon button (`size="icon"`, `h-8 w-8 p-0`)** for every icon-only row action.
- Lay out the Actions cell in a deterministic flex/grid slot sequence where every slot keeps a fixed width.
- **When a conditional action is already active (e.g., `is_default === true`), render its active/disabled visual state in the SAME square slot** (e.g., filled `IconStarFilled` disabled button with instant tooltip `"Current default"`), never `null` and never a guessed-width `<span>`.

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
- Preserve names, values, handlers, validation, disabled, and form-reset behavior.

### B. Pagination, Sorting & Stale-While-Revalidate Contract
- **No silent truncation or mini-table chrome:** Wire pagination (`total > pageSize` or `> 10` rows; never silent `page_size: 100`) and auto-hide the footer when `<= 10` rows fit one page (1-line count only).
- **Shared `<TablePagination />`:** Share one footer across routes (`Showing 1-20 of 60`, `10/20/50`, Prev/Next, `?page=&pageSize=`, `page=1` on filter/search). Align heights, baselines, disabled states, and wrapping; label Rows per page with widest value, 8px gap, and chevron slot.
- **Rows picker:** Use the project Select for Rows when suitable, with the native fallback above; keep numeric page sizes if it emits strings. Widening a trigger only fixes spacing, not dark-OS popup contrast in a light app.
- **SWR, sort, tabs & nulls:** `placeholderData: keepPreviousData` + inline `updating`; `aria-sort` headers + `200-300ms` debounced search; counts on all collection filter tabs or none (never on binary mode toggles); render missing values (`"-"`) in `text-muted` (never link/accent colors).

### C. Accessible Confirmations, Reversible Undo Toasts, Prefetch & Command Menu
- **Toast & Reversible Undo:** Provide a non-blocking `ToastProvider` (bottom-right, interruptible, `role="status"`). Keep accessible `ConfirmDialog` + server-confirmed feedback for payments, approvals, irreversible destruction, or ops without backend undo (never strip required confirmation or fake optimistic success). Use optimistic `onMutate` rollback + `5-6s` Undo toast ONLY when genuinely reversible and backend-supported.
- **Command Menu (`Cmd+K` / `Ctrl+K`) & `?` Shortcuts Help:** For `Operate` apps with `>= 4` routes, add a `0ms`-open Command Menu for instant route jump, scope switch, and primary actions.
- **Prefetch on hover/focus intent:** Prefetch route data or inspector details on pointer-enter/focus (`queryClient.prefetchQuery`) to stay under the `< 400ms` Doherty threshold.
- **BlurHash / LQIP & Predictive Back:** Give image cards explicit `aspect-ratio` + BlurHash/LQIP placeholder (`outline: 1px solid var(--image-outline); outline-offset: -1px;`); sync filter/tab/page/drawer state to URL search params so browser Back/Forward restores exact context.
- **Amazon Safe Triangle:** For hover-opened nested submenus, guard diagonal cursor paths with a triangular corridor (or use click-to-open).

### D. Senior Frontend State, Async & Logic Floor
- **Async Race-Condition Guard:** Pass `AbortController` signals (or keyed TanStack Query / monotonic request-id guards) on every async search, filter, or detail fetch so older slow responses never overwrite newer results.
- **Form Validation Timing ("Reward Early, Punish Late"):** Validate on `blur` or `submit`, then clear errors live on `change` once touched; warn before discarding dirty edits on modal close or route leave; preserve all typed input on network failure with an inline retry action.
- **Three-Way Data States:** Separate **(1) True Empty** (0 records -> first-action CTA), **(2) Filtered Zero-Match** (`"No matches for '...'"` + 1-click `"Clear filters"`), and **(3) Fetch Error** (inline retry banner preserving previously loaded rows when available).
- **Accessible Focus Trap & Trigger Restoration:** Move focus cleanly on modal/drawer/palette open, trap `Tab`/`Shift+Tab`, close on `Escape`, restore focus to the exact trigger on close, and set `scrollbar-gutter: stable`.
- **Per-Row Mutation Isolation & Render Stability:** Lock/spin only the mutated row (`pendingRowIds.has(row.id)`); use stable domain IDs as list keys; memoize derived sort/filter transforms; virtualize unbounded non-paginated feeds (`> 200` rows); lazy-load heavy below-the-fold charts or code editors.

---

## 3. Surfaces, Dark-Mode Legibility, Optical Geometry & Framework Pitfalls

- **Concentric radii & progressive squircles:** `R_inner = max(4px, R_outer - padding - borderWidth)`. Enhance flagship surfaces progressively with `corner-shape: squircle`.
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
- **OKLCH Dark Parity & Inverted Stages:** Follow the Dark-Mode Optical Weight Law in [creative synthesis](./creative-synthesis.md) (canvas lightness 12-18%, primary text 92-96%, elevation +3-4% lightness, shadows off on dark, `color-scheme: light | dark`, dark subtitles >= 14px, labels >= 13px, muted text >= 4.5:1 AA, and high-contrast inverted active pills). Scope explicit `--on-panel` text, button, and badge tokens inside inverted stages.
- **Optical alignment & Anti-Slop Icons:** Subtract 50-80% of decorative icons (zero repeated table row icons, zero tinted icon tiles, zero AI cliche icons). Match stroke weight to font weight (1.5px for regular, 2px for medium/semibold), keep one icon library, trim 2px padding on the icon side of text+icon buttons, and nudge play triangles 1-2px right.
- **Hit-Slop (Buttons, Switches, Checkboxes, Clear Icons & Nav Links):** Guarantee effective hit targets >= 24px desktop and >= 40-44px mobile across buttons, links, tabs, `[role="switch"]`, checkboxes, radios, and `summary` via padding or `::after` hit-slop (44x44px, or 34x44px on tight row icons; never on text inputs). Keep topbar buttons unclipped and mark decorative overlays `pointer-events: none` + `aria-hidden="true"`.
- **Zero-CLS Buttons & Tabs:** Stack button labels (`Save` / `Saving...`) in `inline-grid` with `grid-area: 1/1` and `invisible` inactive states; reserve bold tab width with a hidden bold pseudo-element; set `scrollbar-gutter: stable` where heights vary.
- **Typography, Forms & Framework Translation Pitfalls:**
  - Apply `text-wrap: balance` on headings, `text-wrap: pretty` on body copy, `tabular-nums` on figures, `65-75ch` prose measure, `Intl` formatting, double-submit guards with idempotency keys, preserved input on error, `autocomplete="one-time-code"` on OTP, `spellCheck={false}` on emails/IDs, unbroken paste, `touch-action: manipulation`, 16px mobile inputs, and safe-area bottom inset padding.
  - **Tailwind v4 centering trap:** Tailwind v4 compiles translate utilities to the standalone CSS `translate` property. Combining them with `transform: translate(-50%, -50%)` in custom CSS or `@starting-style` double-shifts modals and command palettes off-center. Use flex/grid centering (`fixed inset-0 grid place-items-center p-4`) or a single transform mechanism, never both.
  - **Tailwind v4 reset & CSS variable hygiene:** Keep resets inside `@layer base`; declare every referenced CSS custom property in theme tokens; prefer `overflow-x: clip` over `100vw` and `100dvh`/`100svh` over `100vh`; pair flex/grid children with `min-w-0` and `shrink-0`; bound modals to `85dvh` with an internal `overflow-y-auto overscroll-contain` body; reserve right padding on mobile native `<select>` so the chevron never collides with text.

*License & third-party MIT notices: see [`../LICENSE`](../LICENSE) and [`../NOTICE.md`](../NOTICE.md).*
