# SUB P1 — E2E scenario matrix (SC-01–SC-20)

**Mode:** Code + test inventory assessment; **runtime verification blocked** unless noted.

| ID | Scenario | Expected (owner acceptance) | Implemented (code-level) | Runtime verified | Finding refs |
|----|----------|-----------------------------|---------------------------|------------------|--------------|
| SC-01 | Active org without commercial contract | No paid contract; access policy explicit | Ops assign can grant Rental; billing inactive | BLOCKED | SUB-F-001 |
| SC-02 | Cancelled sub + operational assign | Should not grant productive access per owner goals | Ops ACTIVE + billing CANCELLED allowed | BLOCKED | SUB-F-002,003 |
| SC-03 | Product assign + access denied | Deny when policy says no | Guard denies without ACTIVE org product | BLOCKED | — |
| SC-04 | Active contract + 100% temp discount | Zero recurring charge locally | DB/API supports; Stripe gap | BLOCKED | SUB-F-016 |
| SC-05 | Discount expires before renewal | Resume list price | Query-time expiry in resolver | BLOCKED | SUB-F-017 |
| SC-06 | Renewal without PM | Dunning / block per policy | Stripe/billing paths exist; UX unverified | BLOCKED | STI |
| SC-07 | Successful PM setup | PM visible after return | Portal handoff | BLOCKED | OBS-010 |
| SC-08 | Abandoned PM setup | No partial broken state | Portal flow | BLOCKED | OBS-010 |
| SC-09 | Scheduled cancel + remaining access | Access until period end | Resolver active; guard unchanged | BLOCKED | SUB-F-001 |
| SC-10 | Terminal cancel + revocation | Revoke productive access | Billing cancelled; ops may remain | BLOCKED | SUB-F-003 |
| SC-11 | New contract after terminal cancel | New draft/activate path | Lifecycle supports new draft | BLOCKED | — |
| SC-12 | Contract changes on all UI surfaces | All tabs reflect change | Partial refresh (overview only) | BLOCKED | SUB-F-008 |
| SC-13 | Invoice list/detail/PDF | Opens and downloads | APIs present | BLOCKED | SUB-F-021 |
| SC-14 | Unauthorized discount mutation | 403 | Master guards + MFA | BLOCKED | — |
| SC-15 | Cross-org commercial data | 403 | resolveOrgScope tests | BLOCKED | specs only |
| SC-16 | Concurrent mutations | Idempotent / lock | Command inbox + lockVersion | BLOCKED | — |
| SC-17 | Stripe sync unavailable | Graceful degradation | Outbox retry; partial UI | BLOCKED | STI |
| SC-18 | Duplicate webhook | Idempotent apply | Webhook dedup (STI) | BLOCKED | STI |
| SC-19 | Pricebook window transition | Assignability rules | Assignability service | BLOCKED | — |
| SC-20 | Historical contract price preservation | Snapshots + pointers | Usage snapshots | BLOCKED | SUB-F-020 |