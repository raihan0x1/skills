# Release Templates: PR Body, Rollback & Human Wizard

## 1. PR Body Shape

```md
## Summary
<1–2 plain sentences + smallest visual: call tree, file tree, pseudocode, or compact Mermaid.>

## Evidence
- **Before:** <failing test output, broken behavior, or screenshot>
- **After:** <passing command output, live verification result, or screenshot>

## Merge Danger
- **Door:** <Two-way door (safe git revert) | One-way door (state why)>
- **Blast radius:** <exact routes, callers, tables, or users affected>
- **Rollback:** <exact revert/flag/recovery step if production regresses>
```

## 2. Production Rollout & Rollback Gate

Check every applicable row before deploying:
1. **Secrets & env vars:** new keys documented in `.env.example` and provisioned in target environment.
2. **Database migrations:** backward-compatible with currently running app version during rollout; backup confirmed before any destructive DDL.
3. **Feature flag / staged rollout:** risky paths guarded or canary-testable where supported.
4. **Rollback path tested/written:** exact command or dashboard action named before deploy starts.
5. **Post-deploy smoke check:** exact URL/command/metric checked within 5 minutes of launch.

## 3. Human-Step Interactive Wizard Rules

When generating a bash wizard for human-only setup/cutover steps:
- Put reusable helpers (`ask`, `ask_secret`, `upsert_env` with `chmod 600`, `open_url`, `confirm`) above a clear `STAGES` section and wrap execution in `run_wizard()` so bash parses the entire file before prompting.
- Make reruns idempotent (show existing non-secret values as defaults; never overwrite populated values silently).
- Validate statically with `bash -n <script>` before handing to the user.
