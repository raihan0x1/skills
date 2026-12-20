Read [CONSTRAINTS.md](CONSTRAINTS.md) before editing Recast. Keep its checks intact.

| Rule | Enforcement |
|---|---|
| Audit shared pagination closed and open, including keyboard and focus | Run `node scripts/check-recast.mjs` from the repository root locally and in CI. Install test tools with the commands in [the workflow](.github/workflows/recast.yml). Follow the Recast Phase 4 review for OS surfaces. |
