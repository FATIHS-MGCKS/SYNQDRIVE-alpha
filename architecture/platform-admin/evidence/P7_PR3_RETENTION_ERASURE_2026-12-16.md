# P7-PR3 — Historical retention + org erasure hooks

| Field | Value |
|-------|-------|
| Inventory | P7-PR3 |
| Acceptance | **P7-RET-01**, **P7-PRIV-01** |
| Owner decision | **OD-MD-P7-RETENTION** (24mo operational / 12mo PII facts) |
| Predecessor | P7-PR2 DAG closed on `main` @ `6d025e8e5` |
| Governance | **GOVERNANCE_REFRESH=V1.2** · MCE V1.1 · fragments-only |
| Feature PR | [#2769](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2769) → `main` @ `84911e05a` |
| Certified feature HEAD | `8e0f072103c3dea58afda43aa042346f3c57277d` |

## Delivered

- Retention policy module (`master-dashboard-historical-retention.policy.ts`) bound to OD windows.
- Batched purge repository + processor + leader-scheduled daily cron (`master_dashboard_historical_retention`).
- Org-scoped erasure hook `eraseOrganization` (P7-PRIV-01); DB cascade on org hard-delete remains complementary.
- Purge run audit table `platform_dashboard_historical_retention_purge_runs`.
- Env gates: contract `MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED` + `MASTER_DASHBOARD_HISTORICAL_RETENTION_DISABLED`.

## Explicit non-goals

- Bounded backfill (P7-PR4), trend APIs (P7-PR5), scheduler leadership certification (P7-PR6).
- Billing financial historical duplication (Billing authority only).
- Production deploy.

Independent review: [`P7_PR3_INDEPENDENT_REVIEW_2026-12-17.md`](P7_PR3_INDEPENDENT_REVIEW_2026-12-17.md) **PASS**. Merge attestation + closeout (MAD-54/MAD-55) per P7 DAG; MCE fragments-only.