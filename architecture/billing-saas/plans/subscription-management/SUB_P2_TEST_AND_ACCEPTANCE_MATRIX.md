# SUB-P2 — Test and acceptance matrix

**Canonical evidence tiers:** `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P2_JOINT_ACCEPTANCE_MATRIX.md` (binding — do not redefine T0–T5 here).

| Tier | Definition |
|------|------------|
| **T0** | Static / contract review |
| **T1** | Automated unit / integration |
| **T2** | Application E2E with mocked or stubbed Stripe |
| **T3** | Genuine Stripe Test Mode |
| **T4** | Performance / load |
| **T5** | Owner-authorized production read-only evidence |

Production writes and deployment are **separate authorization gates**, not T5.

Mocks **cannot** close SUB-F-030 / STI-F024 financial-truth items — require **T3** or **T5** as specified per scenario.

## Canonical contract acceptance tests (CAT)

Source: `CBE_P3_SHARED_CONTRACT_SCHEMAS.md` — identifiers are stable; do not redefine.

| ID | Assertion |
|----|-----------|
| **CAT-01** | Outbox payload rejects `aggregateId` matching `^sub_` |
| **CAT-02** | Duplicate lifecycle webhook `idempotencyKey` → `DUPLICATE` |
| **CAT-03** | Discount projection failure sets commercial block when `failSafeBlockCharges` enabled |
| **CAT-04** | `InvoiceMirrorDTO` / `PaymentMethodMirrorDTO` never include PAN/CVC |
| **CAT-05** | Unsupported schema version → consumer no-op + DLQ evidence |

SF1 certification (SUB-P2-PR-005): **CAT-01**, **CAT-02** on repository CI; peer STI contributions per combined graph.

## SC-01–SC-20 → implementation PR hooks

| ID | Primary SUB PRs | STI peer | Min tier |
|----|-----------------|----------|----------|
| SC-01 | PR-010, PR-011 | — | T1, T2 |
| SC-02 | PR-010, PR-011 | — | T1, T2 |
| SC-03 | PR-012 | — | T1 |
| SC-04 | PR-029, PR-030 | STI-P2-PR-010 | T1, T3 |
| SC-05 | PR-030, PR-031 | STI-P2-PR-010 | T1, T3 |
| SC-06 | PR-020, PR-021 | STI-P2-PR-016 | T3 |
| SC-07–08 | PR-043 | STI-P2-PR-012 | T3, T2 |
| SC-09–11 | PR-002 | STI-P2-PR-003 | T1, T2, T3 |
| SC-12 | PR-041, PR-042 | — | T2 |
| SC-13 | PR-044 | STI-P2-PR-014 | T1, T2, T3 |
| SC-14 | PR-015 | — | T1 |
| SC-15 | all controllers | — | T1 |
| SC-16 | PR-002 | — | T1 |
| SC-17 | PR-043 | STI outbox retry | T1, T2 |
| SC-18 | — | STI-P2-PR-002/003 | T3 |
| SC-19–20 | PR-033 | — | T1 |

Joint acceptance IDs **JA-SC-*** / **JA-OBS-*** per `CBE_P2_JOINT_ACCEPTANCE_MATRIX.md`.

## SUB-P2-PR-052 joint harness (PH-E-ACC)

| Item | Detail |
|------|--------|
| Harness | `backend/src/modules/billing/test-mode/joint-acceptance.harness.ts` |
| Plan | `SUB_P2_JOINT_STRIPE_TEST_MODE_HARNESS.md` |
| Default CI tier | **T1** (`plan` mode, noop Stripe ports) |
| T3 / CAT-03 execute | `STRIPE_TEST_ADMISSION_REQUIRED` — env `STRIPE_TEST_ADMISSION` + `STRIPE_TEST_MODE_WRITE` + `sk_test_*` |
| Production F.S Mobility | Mutations **forbidden**; T5 read-only distinct |