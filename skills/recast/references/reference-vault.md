# Reference Selection, Local BYO Vault & Example Governance

This file defines how `recast` resolves visual references across **public no-vault users** and **local BYO Reference Vault users**, how verified local designs can be saved opt-in for reuse, and how voluntary public contributions are reviewed, curated, benchmarked, and released without leaking private material or ever uploading data automatically.

Default machine-local vault layout (outside the skill repository so the public repo stays clean and small):
- `~/.agents/vaults/recast/catalog.md` -- optional machine-local curated catalog (Tier S/A packs, Skip Blocklist, and Section E Personal Shipped Winners).
- `~/.agents/vaults/recast/stitch/` -- optional local folder of unzipped reference packs.
- `~/.agents/vaults/recast/shipped/` -- optional opt-in local shipped examples (`DESIGN.md`, `example.json`, optional local screenshot).

---

## 1. Visual Direction vs. Engineering Brain

Any reference (fresh principle-based direction, local vault pack, opt-in shipped winner, or user screenshot) supplies **visual direction adapted to the brief ONLY**:
- Color polarity, OKLCH surface luminance ladder, contrast hierarchy, and 1 signature accent
- Typography pairing, scale jump, and spatial/bento composition rhythm
- Focal centerpiece framing and component surface geometry

References **NEVER** require unrequested features/interactions, **NEVER** remove required confirmations (payments, approvals, irreversible operations), and **NEVER** override Phase 3 frontend safeguards:
- **NEVER copy raw prototype HTML** (`cdn.tailwindcss.com`, `material-symbols` bloat, `transition-all`, `hover:scale-`, pure `#000000`/`#FFFFFF` glare, missing pagination, or horizontal overflow).
- Pair the visual direction with the applicable Phase 3 craft (`senior-craft-recipes.md`) while keeping existing product semantics and wiring intact (`--kept dropped=0`).

---

## 2. Deterministic Reference Selection & Transparent No-Vault Fallback

Run one command in Phase 2:
```bash
node <skill-dir>/scripts/vault-sync.mjs --recommend <surface> \
  --polarity <light|dark|both|any> --domain "<keywords>"
```

**Selection priority & guardrails:**
1. **User-supplied reference** (screenshot, URL, or `DESIGN.md`) takes top priority when provided.
2. **Local Opt-In Shipped Winners (Section E) + Local Vault Tier S/A** when `~/.agents/vaults/recast/catalog.md` exists:
   - Strictly filters by locked `surface` and locked `polarity` (mismatches are excluded, not merely score-penalized).
   - Skips any pack on Section D (`Skip Blocklist`).
   - Verifies that every local candidate exists on disk AND has at least one usable entrypoint (`DESIGN.md`, `screen.png`, or `.html`); stale/missing/empty packs are reported under `stale_skipped` and NEVER presented as ready-to-use references.
   - Deduplicates and caps domain keyword weights so repeated/stuffed terms cannot distort ranking.
3. **Transparent No-Vault / No-Local-Match Fallback (`references/audit-and-direction.md`):**
   - Activates automatically when no local vault exists (`no-local-vault`), when `--no-vault` is passed, or when zero usable local entries match the requested surface/polarity (`no-usable-local-match`).
   - Rejects invalid surfaces or invalid polarities clearly (exit 2) and returns `matches: []` honestly (never disguising a stale or polarity-mismatched local pack as a match), directing Phase 2 to generate 3 contrasting fresh flagship directions from `references/audit-and-direction.md` (5 "Wow" Levers, 10 Golden Rules, Visitor Modes, OKLCH parity).

---

## 3. Opt-In Local Example Promotion & Reuse (Zero Automatic Saving or Uploading)

A completed Recast run is **never** saved automatically. Promotion into `~/.agents/vaults/recast/shipped/<slug>/` requires:
1. **Explicit User Opt-In (`--opt-in`):** Without `--opt-in`, `example-vault.mjs promote` runs in dry-run preview mode and writes zero files.
2. **Quality Criteria Thresholds (`evaluateQualityGate`):**
   - `dom_audit_pass: true`, `dom_issues_count: 0`, `unresolved_reviews_count: 0`
   - `wiring_dropped: 0`, `wave2_pileup_files: 0`
   - `visual_gate_verdict`: `PASS_DEFECT_GATE` or `NATIVE_VERIFIED`
   - `critic_verdict: "ship"`
   - 4-pillar checks green: `accessibility_pass`, `responsive_pass`, `performance_pass` all `true`
3. **Heuristic Privacy Pre-Screen:** Blocks hardcoded API keys/tokens/private keys in `DESIGN.md` or metadata before writing.
4. **Concurrency & Overwrite Safety:** Uses an atomic single-writer lock (`.recast-catalog.lock`), stages writes before atomic rename, refuses existing slug/catalog collisions (zero silent overwrites), and rolls back only its own artifacts on failure.
5. **Automatic Reuse Next Time:** Section E rows (`shipped/<slug>`) are parsed by `vault-sync.mjs --recommend` and prioritized on future matching projects (even for users who started with no vault — promoting their first winner creates a local starter `catalog.md`!).

Example commands:
```bash
# Dry-run preview (writes nothing)
node <skill-dir>/scripts/example-vault.mjs promote \
  --slug ops-hud-v1 --surface dashboard --polarity dark \
  --archetype "Ops Telemetry HUD" --design-md ./DESIGN.md \
  --evidence ./evidence.json

# Explicit opt-in local save (zero network calls)
node <skill-dir>/scripts/example-vault.mjs promote \
  --slug ops-hud-v1 --surface dashboard --polarity dark \
  --archetype "Ops Telemetry HUD" --design-md ./DESIGN.md \
  --screenshot ./after-desktop.png --evidence ./evidence.json --opt-in
```

---

## 4. Voluntary Public Contribution Governance (Curated Versioned Releases Only)

**Hard privacy & training boundaries:**
- **Zero automatic upload, zero telemetry, zero model retraining.** Recast never phones home with user designs, screenshots, `DESIGN.md`, or local vault files.
- **Never send local Stitch vault assets or private project captures to external APIs** without explicit user approval and rights clearance.
- **Limitations of automated checks:** `example-vault.mjs`'s regex privacy scanner only detects a bounded set of common secret/PII/path patterns, and `check-quality` evaluates caller-supplied evidence JSON. Automated checks are **pre-screens only** — NEVER a substitute for human verification.

**5-stage public curation lifecycle:**
1. **Voluntary Offline Draft Export:** A contributor explicitly runs:
   ```bash
   node <skill-dir>/scripts/example-vault.mjs export-contribution \
     --slug <recipe-slug> --surface <surface> --polarity <light|dark|both> \
     --archetype "<Name>" --design-md ./DESIGN.md --evidence ./evidence.json \
     --license MIT --out-dir ./proposals --confirm
   ```
   This validates metadata fields, checks quality thresholds, scans the **entire outgoing draft + metadata** with strict public pattern rules (blocking secrets, non-example emails, private IPs, local `/Users/` paths, `stitch_*` vault references, and embedded base64 images), refuses silent overwrites, and writes a local Markdown PR draft only.
2. **Voluntary Pull Request:** The contributor manually reviews the draft and opens a PR with an explicit compatible license (`MIT`, `CC0-1.0`, `Apache-2.0`, or `CC-BY-4.0`) attesting original generalized patterns (zero copied brands, proprietary UIs, customer data, or unclear-rights assets).
3. **Mandatory Human & Automated Screening:** Maintainers independently review **privacy/PII**, **IP/brand/licensing**, and **engineering/visual quality**, and run repo checks (`node scripts/test-recast-core.mjs`, `node scripts/check-recast.mjs`, `skillspector scan ./skills/recast --no-llm`).
4. **Curation & Benchmarking:** Candidates are evaluated across 2-3 representative briefs against existing directions to confirm distinct domain/polarity value, zero slop/filler, and real visual + a11y + responsive + performance quality.
5. **Tagged Versioned Release:** Accepted original patterns with verified licensing/provenance are merged into the repository and published in the next versioned release changelog.

---

## 5. Managing Optional Local Vault Packs

1. Drop unzipped local packs into `~/.agents/vaults/recast/stitch/`.
2. Run the read-only local hygiene scanner (`node <skill-dir>/scripts/vault-sync.mjs`) to detect unextracted `.zip` files, `NEW_UNINDEXED` packs, and deterministic HTML/`DESIGN.md` hygiene issues locally (zero network calls by default).
   *(Note: `--jev` is gated behind an explicit `--allow-external-upload` flag PLUS `RECAST_VISION_API_KEY`/`TYPESAFE_API_KEY` because it transmits base64 screenshots + filenames to `https://api.typesafe.ai/v1/systemone`; NEVER upload private or unclear-rights vault images to external services.)*
3. Inspect candidate screenshots locally, add verified packs to `~/.agents/vaults/recast/catalog.md`, and list weak/slop packs under Section D (`Skip Blocklist`).

### Starter Local `catalog.md` Schema
```markdown
# Local Recast Reference Vault Catalog (Private Machine-Only -- Do Not Publish)

### A. Tier S -- Flagship Winners
| Archetype | Surface | Polarity | Pack / File | Fonts & Visual DNA | Known Bugs to Strip |
|---|---|---|---|---|---|

### B. Hidden HTML Gems
| Archetype | Surface | Polarity | File | Visual DNA |
|---|---|---|---|---|

### C. Tier A -- Domain-Specific Solid Picks
- **Label (`dashboard`):** `pack_folder_name` -- brief notes.

### D. Skip Blocklist (Do NOT Load or Recommend)
- `weak_pack_folder_name`

### E. Personal Shipped Flagship Winners
| Date | Surface | Polarity | Archetype & Project | Visual DNA & Key Wins | Source Reference |
|---|---|---|---|---|---|
```
