# P3-PR1 counter allocator evidence

| Field | Value |
|-------|-------|
| PLAN_SHA | `9993e65488c151a2612f809ce45091c00ade1635` |
| Phase | P3-PR1 |
| Migration | `20261209103000_billing_pricebook_p3_version_counters` |

## Case coverage (development CI)

| caseId | Gate |
|--------|------|
| COUNTER-NEW-BOOK | `pricebook-p3-counter.postgres.integration` |
| VERSION-NON-REUSE | same |
| RC-10 | same + P2 concurrent draft regression |
| ROLLBACK-DUPLICATE | same (counter step) |
| OWN-02 | counter semantics per contract |

Production COUNTER-CUTOVER leg remains checklist-only until OD-P3-CUTOVER.