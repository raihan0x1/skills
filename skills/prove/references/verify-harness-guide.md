# Project Verification Harness Guide (`verify-<app>`)

Use this guide when creating or maintaining a project-local verification skill so any agent (or reviewer) can drive the real application reliably.

## 1. Inspect the Repo First ("Interview the Repo, Not the User")

Find how the app builds, starts from a clean state, seeds fixtures, exposes health checks, and exposes stable interaction handles (CLI commands, HTTP endpoints, or UI routes + accessible roles/`data-testid`).

## 2. Required Sections of `.agents/skills/verify-<app>/SKILL.md`

1. **Launch:** start the app from an isolated/empty temp data directory or test DB, wait for an observable readiness check (not a blind `sleep`), and record the PID(s) you started.
2. **Doctor:** a read-only preflight command checking dependencies, ports, migrations, and environment prerequisites before driving flows.
3. **Drive:** repeatable commands/scripts exercising each core user flow through stable interfaces (CLI args, HTTP endpoints, accessible UI labels/roles).
4. **Evidence:** write logs, JSON responses, or screenshots to a dedicated evidence directory **outside** the temporary workspace that Cleanup deletes, so proof survives cleanup.
5. **Cleanup:** stop only the PIDs/containers you started and remove only temporary directories you created.
6. **Feature Map (`feature-map.md`):** user-POV list of core flows, each with 4 compact fields:
   - **Flow:** what the user accomplishes,
   - **Preconditions:** fixtures/state needed,
   - **Drive command:** exact repeatable check,
   - **Pass signal:** observable output proving success.

## 3. Prove Once Before Handoff

Execute the new `verify-<app>` workflow end-to-end once:
1. Run `Doctor` → `Launch` → drive at least one real flow → save `Evidence` → run `Cleanup`.
2. Confirm the evidence file still exists and is readable **after** Cleanup completes.
3. Confirm no stray background processes remain running.

## 4. Maintaining an Existing Harness

When the app evolves and `verify-<app>` drifts:
1. Compare the feature map against live source routes/commands in parallel read-only reads.
2. Run one serial live pass enforcing `Doctor` after any surprise, checking that evidence survives cleanup, and cleaning up failed-drive residue.
3. Classify every discrepancy strictly:
   - **Doc drift:** feature changed intentionally; update the feature map.
   - **Harness gap:** script/selector/setup broke; fix the harness.
   - **Product bug:** app behavior is broken; report it cleanly without silently editing product code.
