# Spec & Vertical-Slice Templates

## 1. Compact Spec

```md
# Spec: <Feature or Initiative>

## Problem
<2–3 sentences: what fails or is missing today, and for whom.>

## Solution & Observable Behavior
- <User/caller can do X and observe Y>
- <Error/empty/interrupted case behaves as Z>

## Key Decisions & Test Seams
- **Data shape / contract:** <core types, states, invariants>
- **Test seam(s):** <seam name — catches A, leaves B to live check>
- **Related docs:** <links to GLOSSARY.md / docs/adr/ if present>

## Five Likely Failure / Edge Inputs
1. <Empty / zero / missing input>
2. <Boundary value (min, max, off-by-one, timezone/encoding)>
3. <Duplicate / retry / concurrent call>
4. <Invalid / unauthorized / malformed external payload>
5. <Partial failure / interruption / timeout>

## Out of Scope
- <Explicit non-goal>
```

## 2. Vertical Slice Ticket (`.scratch/<feature>/issues/01-<slug>.md` or Tracker Issue)

```md
# <NN>: <Verb-first slice title>

- **Spec:** <spec link or path>
- **Blocked by:** <none | ticket titles>
- **Needs from you:** <external key, account, service, hardware, or human decision (with free/local option) | none>

## Behavioral Goal
<One thin vertical slice working end-to-end.>

## Acceptance Checks
- [ ] <Observable behavior proved by test at agreed seam>
- [ ] <Edge/failure input verified>

## Notes & Constraints
- <Domain terms, expand–contract wave note, or security/a11y constraint>
```
