# CBE-P2 — Joint acceptance matrix

Maps **11** CBE-P0 Owner observations (`CBE_P0_OWNER_OBSERVATIONS.md`), SUB mandatory E2E scenarios, and cross-findings to future evidence tiers.

| ID | Scenario | Owner OBS | Related findings | Evidence tier required | Pass criteria (summary) |
|----|----------|-----------|------------------|------------------------|-------------------------|
| JA-01 | 100% discount subscription | OBS-003 | STI-F004, SUB-F-016 | **Real Stripe Test Mode** | No charge; subscription active |
| JA-02 | Discount expiry → paid renewal | OBS-004 | SUB-F-017–019 | Test Mode + clock/test hooks | Renewal invoice amount correct |
| JA-03 | Subscription cancellation | OBS-005 | SUB-F-012, STI-F021 | Test Mode + lifecycle | Cancel_at_period_end honored |
| JA-04 | Product entitlement after cancel | OBS-006 | SUB-F-013–014 | App + API | Access matches OD-001 policy |
| JA-05 | Payment method setup | OBS-007 | STI-F010–011, SUB-F-009 | Test Mode SetupIntent/portal | PM attached + mirrored |
| JA-06 | Invoice list/detail | OBS-008 | STI-F012–013 | Test Mode | Tenant sees mirrored rows |
| JA-07 | Invoice PDF download | OBS-009 | STI-F014–015 | Test Mode | PDF or documented error |
| JA-08 | Webhook recovery | OBS-010 | STI-F002/F003, SUB-F-006 | Test Mode + replay | Idempotent; no duplicate state |
| JA-09 | Tenant isolation | OBS-011 | SUB-F-021 | Multi-tenant test | No cross-org invoice/PM |
| JA-10 | Financial consistency | OBS-002 | KPI + billing dashboards | Test Mode + reconciliation job | Totals match Stripe |
| JA-11 | Production baseline | OBS-001 | STI-F024, SUB-F-030 | **Production read-only** (separate authorization) | Symptom verification only |

**Mocked unit/integration tests** satisfy development only; **do not** substitute for JA-01–JA-10 Test Mode column.

**JOINT_ACCEPTANCE_MATRIX_READY:** YES (requirements defined; execution not authorized).