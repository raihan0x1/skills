# Stack Guide: Postgres & Supabase

Read on demand before writing migrations, schemas, queries, RLS policies, or diagnosing database slowness.

## Schema & Safe Migrations
- Choose accurate column types up front (`timestamptz` not bare `timestamp`, `numeric` for money — never float, `bigint`/`uuid` keys, explicit `NOT NULL` and `CHECK` constraints enforcing invariants at the DB layer).
- Treat schema changes through **expand–contract** when live traffic exists: add new columns/tables first, backfill safely in batches, switch application reads/writes, then drop legacy columns in a later release.
- Any destructive migration (`DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, irreversible type cast) is a **one-way door** requiring backup verification and an explicit **Stop Point**.
- On populated production tables, build indexes `CONCURRENTLY` (outside a transaction block where supported) to avoid write locks.

## Query Performance & Connections
- Index foreign keys and frequent `WHERE` / `ORDER BY` / composite filter predicates; verify plans with `EXPLAIN (ANALYZE, BUFFERS)` on realistic row counts before claiming a query optimization.
- Bound every list/history query (`LIMIT` + stable cursor/keyset pagination for deep lists), avoid `SELECT *` on wide tables, and eliminate N+1 per-row queries inside application loops.
- Keep transactions short (never hold a DB transaction open across external HTTP/LLM calls); respect connection pool limits (`PgBouncer`/transaction pooling) and use parameterized queries exclusively.

## Row-Level Security (Supabase / Multi-Tenant Postgres)
- Enable RLS on every user-accessible table exposed via PostgREST/Supabase client keys; default-deny when no policy matches.
- Keep RLS predicates index-friendly (wrap `auth.uid()` in `(select auth.uid())` where Postgres would otherwise re-evaluate per row, and index tenant/owner columns).
- **Verify RLS with negative tests:** prove that Tenant B / anonymous callers cannot read, update, or delete Tenant A's rows — never rely on visual policy inspection alone.
