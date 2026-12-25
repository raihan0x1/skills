# Testing & Mocking Discipline

## Test Behavior, Not Implementation

Write tests through the module's public seam so they:
- **Fail** when observable user/caller behavior breaks, and
- **Pass** when internals are refactored without changing behavior.

## Four Anti-Patterns to Reject

1. **Implementation-coupled tests:** asserting private helper calls, internal call order, or exact private state fields instead of observable outputs/side effects.
2. **Tautological tests:** recomputing expected output using the production code's own formula so the test can pass even when the formula is wrong. Assert against an independent oracle or concrete known values.
3. **Mock drift:** hand-typing fake API/DB payloads from memory that diverge from the real schema. Derive boundary mocks from recorded fixtures, authoritative schemas/types, or contract tests.
4. **Horizontal slicing:** writing 20 tests before any code exists; build one thin red → green slice at a time so each test shapes the design immediately.

## Four-Tier Dependency Placement Ladder

Choose the lightest real test boundary that catches the bug class:
1. **In-process pure logic:** test directly with zero mocks.
2. **Local-substitutable (SQLite, temp dirs, local HTTP server):** test against the real local dependency in an isolated temp path rather than mocking filesystem/DB calls.
3. **Remote-but-owned services:** test behind a typed adapter seam (only create a seam when 2+ adapters exist, such as live + test fake).
4. **True external third-party APIs (Stripe, OAuth, external LLMs):** mock at the outermost typed client boundary using schema-verified payloads, not raw string-matched `fetch()` stubs.
