# Stack Guide: Python

Read on demand when designing, building, or reviewing Python services, CLIs, or scripts. Mechanical checks belong in `ruff` and `ty`/`mypy`; this guide covers reliability and architecture habits.

## Modern Tooling & Typing
- Prefer `uv` for lockfiles/environments, `ruff` for lint + formatting, and strict type checks (`ty` / `mypy` / `pyright`) wired into CI.
- Annotate public function signatures, return types, and boundary models; keep core business logic in pure functions separated from I/O adapters.

## Boundaries, Async & Data Access
- Parse and validate external inputs (HTTP bodies, CLI args, env config, external JSON/CSV) **once at the boundary** (Pydantic / typed dataclasses) so downstream logic never checks `if d.get("x") is None` five layers deep.
- Set explicit timeouts on every outbound HTTP, DB, and subprocess call; close resources deterministically with context managers (`with` / `async with`).
- Avoid blocking synchronous I/O inside `async def` loops; bound concurrent fan-out explicitly (`asyncio.Semaphore` / worker pool cap) and handle graceful cancellation/shutdown.
- Bound list/history queries (`LIMIT`), batch per-item lookups (`IN`-style) outside loops, and avoid mutating shared module-level defaults (`def f(x=[])`).

## Testing & Packaging
- Isolate tests with `tmp_path` / ephemeral DBs and explicit dependency injection — never mutate global user config (`~/.config`, real env) or hit live third-party APIs in unit tests.
- Keep scripts/CLIs safe for non-interactive runs: check exit codes, avoid bare `except Exception: pass` that swallows real failures, and redact secrets from logs.
