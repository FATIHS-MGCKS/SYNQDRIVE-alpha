# CBE-P2 — Joint acceptance matrix (closeout v2)

Reconciled against `CBE_P0_OWNER_OBSERVATIONS.md`, `SUB_P1_E2E_SCENARIO_MATRIX.md`, `STI_P1_FUTURE_RUNTIME_EVIDENCE_REQUIREMENTS.md`, and merged findings registers.

**RCG themes:** Ten `CBE-P2-RCG-*` groups are **integration lenses only** — acceptance is tracked per scenario below, not collapsed to ten tests.

## Evidence tier definitions

| Tier | Label | When sufficient |
|------|--------|-----------------|
| **T0** | Static / contract review | Documentation gates, intentional release flags |
| **T1** | Automated unit / integration | Postgres integration, `resolveOrgScope`, lifecycle unit specs, guard tests |
| **T2** | Application E2E (mocked or stubbed Stripe) | UI flows, drawer consistency, error handling without live Stripe |
| **T3** | Stripe Test Mode | Webhooks, mirrors, coupons, invoices, PM setup with real Stripe test objects |
| **T4** | Performance / load | Latency, duplicate-query elimination (OBS-008); not Stripe-specific |
| **T5** | Production read-only | Owner-authorized snapshot of reported org symptoms (OBS pack) |

Mocks **cannot** close STI-F024 / SUB-F-030 financial-truth items — those require **T3** (or **T5** for symptom-only OBS).

---

## Owner observations → joint acceptance (OBS-001–011)

| OBS | Owner observation (summary) | JA ID | SUB SC | Related findings | Evidence tier | Pass criteria (summary) |
|-----|----------------------------|-------|--------|------------------|---------------|-------------------------|
| **OBS-001** | MA org details show **cancelled** subscription | JA-OBS-001 | SC-09, SC-10 | STI-F009, STI-F021, SUB-F-007; STI #10 cancel | **T2** + **T3** for Stripe status parity | MA billing tab status matches lifecycle + Stripe mirror after cancel |
| **OBS-002** | Rental **assignable** while subscription cancelled | JA-OBS-002 | SC-02, SC-10 | SUB-F-001–003, F-013–014; STI-F026 | **T1** guards + **T2** E2E + **Owner OD-001/002** | Assign behavior matches chosen entitlement policy |
| **OBS-003** | Product assignment vs subscription **inconsistent** | JA-OBS-003 | SC-02, SC-03 | SUB-F-001–003; STI-F026 | **T1** + **T2** | Single visible truth across MA + org surfaces |
| **OBS-004** | **Individual commercial conditions** insufficient | JA-OBS-004 | SC-04, SC-19, SC-20 | SUB-F-016–020; OBS-004 | **T1** API + **T2** MA drawers | Draft/activate with org-specific price/discount preconditions |
| **OBS-005** | **Org discounts** (incl. 100%) + **validity periods** | JA-OBS-005 | SC-04, SC-05 | STI-F004; SUB-F-016–019; OD-003 | **T1** local rules + **T3** coupon lifecycle | Create/activate/modify/remove/expire/renew per OD-003 |
| **OBS-006** | Org billing detail vs **Contract Actions drawer** disconnected | JA-OBS-006 | SC-12 | SUB-F-006–008, F-004–005 | **T2** Playwright / MA E2E | Same contract state on org detail, drawer, control center |
| **OBS-007** | **Master Admin payment method** management incomplete | JA-OBS-007 | — | STI-F010–011, F-020; SUB-F-009 | **T2** + **T3** for Stripe attach | MA PM tab mounted; setup/list/default functional |
| **OBS-008** | Org Billing / Subscription **slow / inconsistent** | JA-OBS-008 | — | SUB-F-010; STI perf refs | **T4** + **T2** | Bounded load; no duplicate invoice fan-out; consistent loading states |
| **OBS-009** | Org **invoices fail to open** | JA-OBS-009 | SC-13 | STI-F012–015, F-006–007; SUB-F-021 | **T1** API contract + **T2** UI + **T3** mirror | Drawer opens; correct errors when mirror missing |
| **OBS-010** | Org **Add Payment Method** needs verification | JA-OBS-010 | SC-07, SC-08 | STI-F008, F-010–011; SUB-F-009, F-022, F-024 | **T3** (SetupIntent/portal) + **T2** UX | Success + abandon paths; PM mirrored |
| **OBS-011** | Workflows **not production-ready** (holistic) | JA-OBS-011 | SC-01–20 rollup | SUB-F-027, F-030; STI-F024–025 | **T3** bundle + P7 gate | Joint matrix SC coverage + Owner P7 authorization |

---

## SUB mandatory scenarios (SC-01–SC-20) → joint acceptance

| SC | Scenario | JA ID | OBS | Evidence tier | Finding hooks |
|----|----------|-------|-----|---------------|---------------|
| SC-01 | Active org without commercial contract | JA-SC-01 | OBS-003 | **T1**, **T2** | SUB-F-001 |
| SC-02 | Cancelled sub + operational assign | JA-SC-02 | OBS-002,003 | **T1**, **T2** | SUB-F-002,003 |
| SC-03 | Product assign + access denied | JA-SC-03 | OBS-003 | **T1** | ProductLicenseGuard specs |
| SC-04 | Active contract + 100% temp discount | JA-SC-04 | OBS-005 | **T1**, **T3** | SUB-F-016, STI-F004 |
| SC-05 | Discount expires before renewal | JA-SC-05 | OBS-005 | **T1**, **T3** | SUB-F-017–019 |
| SC-06 | Renewal without PM | JA-SC-06 | — | **T3** | STI-F016, dunning paths |
| SC-07 | Successful PM setup | JA-SC-07 | OBS-010 | **T3**, **T2** | STI-F010–011 |
| SC-08 | Abandoned PM setup | JA-SC-08 | OBS-010 | **T2** | Portal return handling |
| SC-09 | Scheduled cancel + remaining access | JA-SC-09 | OBS-001 | **T1**, **T2**, **T3** | SUB-F-001, STI-F021 |
| SC-10 | Terminal cancel + revocation | JA-SC-10 | OBS-002 | **T1**, **T2** + OD-001 | SUB-F-003, F-013–014 |
| SC-11 | New contract after terminal cancel | JA-SC-11 | — | **T1**, **T2** | Lifecycle specs |
| SC-12 | Contract changes on all UI surfaces | JA-SC-12 | OBS-006 | **T2** | SUB-F-008 |
| SC-13 | Invoice list/detail/PDF | JA-SC-13 | OBS-009 | **T1**, **T2**, **T3** | SUB-F-021, STI-F012–015 |
| SC-14 | Unauthorized discount mutation | JA-SC-14 | — | **T1** | MasterBillingGuard + MFA |
| SC-15 | Cross-org commercial data | JA-SC-15 | — | **T1** | `resolveOrgScope` integration |
| SC-16 | Concurrent mutations | JA-SC-16 | — | **T1** | Command inbox / lockVersion |
| SC-17 | Stripe sync unavailable | JA-SC-17 | OBS-008 | **T1**, **T2** | STI outbox retry; SUB-F-006 |
| SC-18 | Duplicate webhook | JA-SC-18 | — | **T3** | STI-F006, F-002, F-003 |
| SC-19 | Pricebook window transition | JA-SC-19 | OBS-004 | **T1** | Pricebook assignability |
| SC-20 | Historical contract price preservation | JA-SC-20 | OBS-004 | **T1** | SUB-F-020 |

---

## Thematic coverage checklist (explicit)

| Theme | JA coverage |
|-------|-------------|
| Individual commercial conditions | JA-OBS-004, JA-SC-19, JA-SC-20 |
| 100% temporary discounts | JA-OBS-005, JA-SC-04 |
| Discount changes after activation | JA-OBS-005 (OD-003 modify path), STI harness #5–6 |
| Discount expiry and paid renewal | JA-OBS-005, JA-SC-05, JA-SC-06 |
| Product assignment vs productive access | JA-OBS-002, JA-OBS-003, JA-SC-02–03, JA-SC-10 |
| Scheduled and terminal cancellation | JA-OBS-001, JA-SC-09–10 |
| Contract Actions drawer consistency | JA-OBS-006, JA-SC-12 |
| Master Admin payment method management | JA-OBS-007 |
| Organization Add Payment Method | JA-OBS-010, JA-SC-07–08 |
| Invoice opening and downloading | JA-OBS-009, JA-SC-13 |
| Billing performance | JA-OBS-008, JA-SC-17 (degradation) |
| Tenant isolation | JA-SC-15, STI harness #14 |
| Financial accuracy | JA-SC-04–06, JA-SC-13, JA-OBS-011; KPI reconciliation (future Billing KPI plan) |

**JOINT_ACCEPTANCE_MATRIX_INTEGRITY:** **CORRECTED** (prior JA-01–11 matrix used wrong OBS cross-refs; superseded by tables above).

**OWNER_OBSERVATIONS_ACCEPTANCE_MAPPED:** 11/11  
**SUB_SCENARIOS_ACCEPTANCE_MAPPED:** 20/20