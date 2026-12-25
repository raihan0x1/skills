# Stack Guide: TypeScript, React & Next.js

Read on demand when designing, building, or reviewing TypeScript / React / Next.js code. Mechanical checks belong in `tsconfig.json` and ESLint; this guide covers high-leverage design and performance habits.

## TypeScript Discipline
- Enable `strict: true` and `noUncheckedIndexedAccess: true` where feasible; treat compiler errors as design feedback rather than silencing them with `as` or `@ts-ignore`.
- Parse external payloads (HTTP responses, form data, URL params, env vars, JSON storage) **once at the boundary** (`zod` / `valibot` / explicit validators) and trust narrow internal types inside domain logic.
- Model exclusive states with one **discriminated union** (`{ status: 'idle' } | { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }`) instead of overlapping booleans (`isLoading`, `isError`, `hasData`).
- Prefer `unknown` over `any`, `satisfies` over type assertions, and exhaustive `switch` checks on unions.

## React & Next.js Composition & Performance
- **Eliminate request waterfalls:** fetch independent data in parallel (`Promise.all`) or server-side; avoid chaining `useEffect` fetches for data that belongs in a server component, loader, or single query.
- **Keep bundles lean:** lazy-load heavy below-the-fold libraries (charts, rich editors, PDF/canvas viewers, maps) via dynamic `import()`.
- **Composition over boolean prop explosion:** when a component grows past ~6–8 mutually interacting boolean flags (`isCompact`, `hasFooter`, `showHeaderIcon`, ...), switch to explicit compound slots/children rather than stacking conditional branches.
- **Derive state instead of syncing it:** compute derived values during render instead of mirroring props into `useState` + `useEffect`.
- **Interactive UI & accessibility:** check both closed and open states (keyboard `Escape`/`Enter`/arrows, focus return, dark-mode contrast, reduced motion); hand visual audits, redesigns, and live browser QA to **`recast`**.
