# Stack Guide: Rust

Read on demand when designing, building, or reviewing Rust binaries, services, or libraries. Mechanical checks belong in `cargo clippy` and `rustfmt`.

## Types, Ownership & Error Handling
- Encode domain invariants in `enum` state machines and newtype wrappers (`struct UserId(String)`) so illegal states fail to compile.
- Return structured `Result<T, E>` (`thiserror` for library/domain errors, `anyhow` at CLI/app boundaries); avoid `.unwrap()` and `.expect()` on fallible runtime input, I/O, or network data in production paths.
- Prefer borrowing (`&str`, `&[T]`) at API boundaries and avoid speculative `.clone()` inside hot loops; reach for `Arc` / interior mutability only when shared ownership is truly required.
- Isolate any `unsafe` block to the smallest possible scope with an explicit `// SAFETY:` comment proving the invariant the compiler cannot check.

## Concurrency, Async & State Integrity
- Eliminate shared mutable state before reaching for locks (give each concurrent writer its own key/channel/file first).
- Never hold a `std::sync::Mutex` guard across an `.await` point; offload CPU-heavy or blocking filesystem work from async executors (`spawn_blocking`).
- Write persistent local state atomically (write temp file in same directory → fsync when durability matters → atomic rename), design operations to be idempotent on retry, and handle `SIGTERM`/`SIGINT` cleanly for daemons.

## Verification Gates
- Run `cargo test` and `cargo clippy --all-targets -- -D warnings` (or the repo's configured check command) before claiming done; verify release-mode numbers with `cargo build --release` before benchmarking performance.
