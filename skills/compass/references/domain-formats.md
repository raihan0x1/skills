# Domain & Decision Formats

Create files lazily: only when the first real term, qualifying ADR, or multi-session map is needed.

## 1. `GLOSSARY.md`

Keep `GLOSSARY.md` pure domain language — no specs, no implementation details, and no generic programming terms (timeouts, retries, helpers).

```md
# <Context Name>

<1–2 sentences describing what this context is and why it exists.>

## Language

**Canonical Term**:
<1–2 sentence definition of what it IS. Bold other **Glossary Terms** inside the sentence.>
_Avoid_: Synonym A, overloaded word B
```

- Single-context repo: one `GLOSSARY.md` at the repo root.
- Multi-context repo: `GLOSSARY-MAP.md` at root listing each bounded context (`src/<ctx>/GLOSSARY.md`) and how contexts exchange events/IDs.
- Qualify generic nouns inside one context (`Message Action`, not bare `Action`).

## 2. Architecture Decision Records (`docs/adr/NNNN-slug.md`)

Number sequentially by scanning `docs/adr/`. Require **all three gates**:
1. Hard to reverse,
2. Surprising to a future reader without context,
3. Chosen over genuine alternatives for concrete reasons.

```md
# <Short title of the decision>

<1–3 sentences: context, decision, and why.>

## Considered Options
- **<Rejected option>:** <concrete reason it was rejected.>

## Consequences
- <Non-obvious downstream trade-off or invariant.>
```

Include `Considered Options` and `Consequences` only when they carry real value. When a decision changes later, write a new ADR noting the replaced approach and delete the old ADR (git preserves history).

## 3. Multi-Session Decision Map (Fog Mode)

Keep the map as a concise index (1 line per decision), stored in the project tracker or `.scratch/<initiative>/decision-map.md`:

```md
# Decision Map: <Initiative>

- **Destination:** <observable end state>
- **Settled decisions:**
  - <Decision title> — <1-line outcome + link/ADR>
- **Open decisions (sharp questions):**
  - <Decision title> *(blocked by: <none | title>)*
- **Fog (not yet specified):**
  - <Unknown area — cannot phrase sharply yet>
- **What I need from you** *(omit if nothing external is needed)*:
  - **<Item>:** <what it is for>. Free alternative: <option | none>. Runs locally: <yes (local option) | no>. Needed: <now | before which step>.
- **Out of scope:**
  - <Explicit exclusion>
```
