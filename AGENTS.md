Read [CONSTRAINTS.md](CONSTRAINTS.md) before editing Recast. Read [GLOSSARY.md](GLOSSARY.md) and [docs/adr/](docs/adr/) before changing Hanster Suite architecture. Keep all checks intact.

| Rule | Enforcement |
|---|---|
| Audit shared pagination closed and open, including keyboard and focus | Run `node scripts/check-recast.mjs` from the repository root locally and in CI. Install test tools with the commands in [the workflow](.github/workflows/recast.yml). Follow the Recast Phase 4 review for OS surfaces. |
| Confirm every agent obeys the guard hooks, not only that the hooks answer | After changing `hooks/`, `hooks.json`, or hook wiring in `scripts/install.mjs`, run `node scripts/probe-live-guards.mjs` locally. It needs logged-in agent CLIs, so CI cannot run it. |
| Keep Hanster Suite manifests, skill tiers, hooks, and links in sync | Run `node scripts/check-suite.mjs` and `node scripts/test-hanster.mjs` from the repository root locally and in CI. |
