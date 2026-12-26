---
name: compass
description: Sharpen raw ideas, reframe vague problems into engineering terms, run relentless design-tree decision interviews, and maintain GLOSSARY.md and ADRs inline before writing code.
disable-model-invocation: true
---

# Compass

Answer in the user's language, using plain explanations and concrete examples. Your goal is **shared understanding before code** — resolve every decision branch, sharpen the domain language, and leave durable documentation only when facts settle.

Read [domain-formats.md](./references/domain-formats.md) when creating or editing `GLOSSARY.md`, `docs/adr/`, or a multi-session decision map.

## 1. Ground yourself in facts first

Look up repository facts directly before consulting the user: inspect existing `GLOSSARY.md`, `docs/adr/`, `AGENTS.md`, `CONSTRAINTS.md`, and relevant code paths (use `xray` or a fresh read-only subagent for wide reads). Reserve questions strictly for **decisions** only the user can make.

## 2. Reframe & sharpen (only when the prompt is vague or exploratory)

If the user brings a raw symptom or fuzzy idea without clear framing:
1. **Disambiguate:** if the description fits 2–3 different problem classes, list each with the concrete sign that tells them apart and state the likeliest fit.
2. **Upgrade vocabulary:** offer 5–10 accurate engineering terms tied directly to parts of their description (and real verified patterns or neighboring-field analogies, noting where each analogy breaks).
3. **Play back:** restate the core goal and what "done" looks like in 2–3 plain sentences so misreadings are caught in one turn.

Skip straight to Step 3 when the request is already concrete.

## 3. Work the design tree in frontier rounds

Model all open choices as a **design tree** where settled decisions unlock downstream branches.

1. Identify the **frontier**: every decision whose prerequisites are already settled (hold downstream questions for later rounds).
2. Ask the entire frontier in one numbered round, wording each question so `"yes"` accepts your recommendation:

```text
❓ **Q1** - **<short title>**: <plain question with concrete options/trade-offs>

➡️ <recommended answer and brief reason>

---

❓ **Q2** - **<short title>**: <plain question>

➡️ <recommended answer>
```

3. **Challenge actively as you go:**
   - Call out conflicting or overloaded terms (*"GLOSSARY.md defines X as A, but here it means B — which is right?"*).
   - Invent concrete edge-case scenarios that stress-test boundaries between concepts.
   - Surface contradictions between what the user assumes and what the existing code actually does.
4. **Update domain docs inline (inside a code repository):**
   - The moment a project-specific term settles, add or update it in `GLOSSARY.md` (tight 1–2 sentence definition of what it IS, `_Avoid_:` synonyms, zero implementation specs).
   - Offer an ADR in `docs/adr/NNNN-slug.md` **only when all three gates hold**: (a) hard to reverse, (b) surprising without context, and (c) result of a real trade-off. If a new decision supersedes an old ADR, record the old option in the new ADR and delete the obsolete file.
5. Repeat rounds until the **frontier is empty**.

## 4. Multi-session fog mode (huge or greenfield initiatives)

When the problem is too big or foggy to resolve in one session, switch to a **Decision Map** (format in [domain-formats.md](./references/domain-formats.md)): record `Destination`, `Settled decisions`, `Open decisions (sharp questions)`, `Fog (not yet specified)`, `What I need from you` *(omit if nothing external is needed)*, and `Out of scope`, then resolve **one decision branch at a time** across sessions without starting implementation prematurely.

## Stop Point

Do not edit application code or run implementation steps during `/compass`. When the frontier is empty, summarize all settled decisions, updated glossary terms/ADRs, and explicit out-of-scope items.

Whenever the plan needs external prerequisites from the user (API keys, accounts, paid services, hardware, or human decisions), add a concise **What I need from you** list — one item per prerequisite:

```text
- **<item>**: <what it is for>. Free alternative: <option or none>. Runs locally: <yes (local option) | no>. Needed: <now | before which step>.
```

Omit **What I need from you** if nothing external is needed. Wait for the user's confirmation, then end with the concrete next command (`Next: /slice` for multi-slice work, or `forge` / `recast` for a single-session build; use `$` on Codex).
