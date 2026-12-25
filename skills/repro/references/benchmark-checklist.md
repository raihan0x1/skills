# Performance & Benchmark Checklist

Never report or act on a speedup, latency, throughput, or regression number until every check below is settled. If item 1, 2, or 7 is unproven, label the result **`inconclusive`**.

## 1. Seven-Rung Performance Ladder (Try in Order)
1. **Don't do it** — eliminate unnecessary work entirely.
2. **Don't do it again** — cache/memoize or hoist invariant work out of loops.
3. **Do it less** — bound queries (`LIMIT`), batch per-item lookups (`IN`), narrow payloads.
4. **Do it later** — lazy-load heavy below-the-fold modules or defer non-critical work.
5. **Do it off the hot path** — move slow/batched work to background queues with bounded concurrency.
6. **Do it concurrently** — parallelize independent I/O safely without shared-state races.
7. **Do it cheaper** — swap algorithm, index, or lower-overhead data structure.

## 2. Seven Benchmark Verification Checks
1. **Limiter ("Why not 2x faster?"):** identify the actual bottleneck (CPU, DB query plan/`EXPLAIN`, lock contention, network RTT, serialization, GC) via profiling before optimizing.
2. **Production-like setup:** test with realistic data volume, release/production build flags, and real concurrency — not tiny dev fixtures or debug builds.
3. **Physical sanity check:** compare measured throughput/latency against hardware/network bounds so impossible numbers catch measurement bugs immediately.
4. **Correctness & error count:** verify zero silent errors, timeouts, dropped rows, or altered results during the benchmark run.
5. **Alternating A/B repeats:** run at least **5 alternating baseline vs candidate trials** (after warmup) and report **median + min–max range**, not a single cherry-picked best run.
6. **End-to-end relevance:** measure both the micro-operation and the user-visible end-to-end flow to prove the micro win actually moves the real metric.
7. **Work actually ran:** confirm lazy evaluation, dead-code elimination, HTTP/DB caching, or skipped steps did not short-circuit the timed work.

## 3. Hillclimb Loop (Sustained Metric Optimization)
When iterating toward a concrete target metric:
- Freeze the benchmark harness first (never change the measuring stick mid-run).
- Change **one hypothesis per iteration**, measure before/after, commit only accepted wins, and cleanly revert non-wins.
- Log each trial (`iteration`, `hypothesis`, `median_before`, `median_after`, `kept/reverted`) so dead ends are never repeated.
