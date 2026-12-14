# STI P1 — Test evidence matrix

**Verdict:** **MOCK_HEAVY** — no `REAL_STRIPE_TEST_MODE` CI proof in P1.

| Class | Billing Stripe-related |
|-------|------------------------|
| STATIC | Architecture docs, matrix constants |
| UNIT | Mappers, small pure helpers |
| MOCKED_INTEGRATION | Majority of `billing-stripe-sandbox.matrix.ts` tagged runs |
| DATABASE_INTEGRATION | Reconciliation/outbox specs with Postgres |
| BROWSER_E2E | Limited tenant billing surfaces |
| REAL_STRIPE_TEST_MODE | **NONE** executed in P1 (STI-F024) |
| PRODUCTION_READ_ONLY | P1R historical only — not refreshed |

Fixture coverage ~12/23 webhook types (STI-F025).
