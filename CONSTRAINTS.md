# Recast pagination

Run `node scripts/check-recast.mjs` locally and in CI with Playwright and Chromium installed.
The shipped probe stays dependency-free.

| Constraint | Reason | Enforcement |
|---|---|---|
| At least 8 CSS px between value and arrow | Keep a visible gap even at the widest page size. Reserve 16px for an unmeasurable browser arrow as a review heuristic. | Chromium regression, both themes and viewport sizes |
| No missed menu polarity inversions or skipped native reviews in the fixtures | A closed trigger cannot prove popup parity. | Same regression, including keyboard opening, cancel, commit and focus |
| All existing Recast self-tests pass | Preserve unrelated checks. | Same command |

Keep secrets and private captures out of fixtures. No new suppressions, stubs, skipped tests or weakened assertions.
