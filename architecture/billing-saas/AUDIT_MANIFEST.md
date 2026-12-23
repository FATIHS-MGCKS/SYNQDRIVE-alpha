# Billing (SynqDrive SaaS) — Audit Manifest

| Field | Value |
|-------|-------|
| MODULE | Billing (SynqDrive SaaS) |
| MODULE_SLUG | `billing-saas` |
| AUDIT_STARTED_AT | 2026-11-22 (P6C2 evidence & governance seal) |
| REGISTRY_STATUS_AT_START | `NOT_STARTED` |
| REGISTRY_STATUS_AT_END | `AUDIT_IN_PROGRESS` |
| AUDIT_MODE | Repository bootstrap + disposable Postgres evidence index |
| PRODUCTION_BASELINE | P1R owner-authorized read-only 2026-12-08: `EXPOSURE_FOUND`; sanitized evidence retained |
| P1_CONTRACT | **REGISTERED** 2026-12-07 — [`contracts/`](contracts/) (implementation binding P2–P7) |
| P2_IMPLEMENTATION | Integrity/atomicity merged PR #2566 @ `64b378753`; production rollout **BLOCKED** |
| P3_P7_PLAN | **ADMITTED** 2026-12-09 — plan SHA `9993e65488c151a2612f809ce45091c00ade1635`; [`plans/BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](plans/BILLING_P3_P7_PLAN_ADMISSION_RECORD.md) |
| CBE_P0_DISCOVERY | 2026-12-14 — commercial billing E2E inventory (read-only); [`audits/commercial-billing-e2e/CBE_P0_DISCOVERY_MANIFEST.md`](audits/commercial-billing-e2e/CBE_P0_DISCOVERY_MANIFEST.md) @ baseline `3df2b60d9` |
| SUB_P1_DEEP_AUDIT | 2026-12-14 — subscription & contract management deep audit (read-only); [`audits/subscription-management/SUB_P1_AUDIT_MANIFEST.md`](audits/subscription-management/SUB_P1_AUDIT_MANIFEST.md) @ baseline `e7adf101c` |
| STI_P1_DEEP_AUDIT | 2026-12-14 — Stripe integration comprehensive deep audit (read-only); [`audits/stripe-integration/STI_P1_AUDIT_MANIFEST.md`](audits/stripe-integration/STI_P1_AUDIT_MANIFEST.md) @ baseline `e7adf101c` |
| CBE_P2_INTEGRATION_AUDIT | 2026-12-14 — cross-workstream STI+SUB integration reconciliation (read-only); [`audits/commercial-billing-e2e/CBE_P2_INTEGRATION_AUDIT_MANIFEST.md`](audits/commercial-billing-e2e/CBE_P2_INTEGRATION_AUDIT_MANIFEST.md) @ baseline `57dfc081a` |
| CBE_P3_TARGET_ARCHITECTURE | 2026-12-15 — Owner-approved decisions (7/7) + coordinated STI/SUB target architecture (design); [`audits/commercial-billing-e2e/CBE_P3_FINAL_ARCHITECTURE_CERTIFICATION.md`](audits/commercial-billing-e2e/CBE_P3_FINAL_ARCHITECTURE_CERTIFICATION.md) @ baseline `be703ebdb` |
| CBE_P3_COMMERCIAL_POLICY_CLOSEOUT | 2026-12-15 — OPD-01/02 Owner-approved commercial policies (9/9 total approvals); [`audits/commercial-billing-e2e/CBE_P3_FINAL_COMMERCIAL_POLICY_CERTIFICATION.md`](audits/commercial-billing-e2e/CBE_P3_FINAL_COMMERCIAL_POLICY_CERTIFICATION.md) @ baseline `1334819f7` |
| SUB_P2_MASTER_PLAN | 2026-12-15 — SUB master implementation plan (planning only); [`plans/subscription-management/SUB_P2_MASTER_IMPLEMENTATION_PLAN.md`](plans/subscription-management/SUB_P2_MASTER_IMPLEMENTATION_PLAN.md) @ baseline `1412e288a` |
| STI_P2_MASTER_PLAN | 2026-12-15 — STI master implementation plan (planning-only, no implementation); [`audits/stripe-integration/STI_P2_MASTER_IMPLEMENTATION_PLAN.md`](audits/stripe-integration/STI_P2_MASTER_IMPLEMENTATION_PLAN.md) @ baseline `1412e288a`; merged `ef8c38bb77603bcb98df0c3b2737ede39ab2c791` (#2730) |
| SUB_STI_P2_PA01_BILATERAL | 2026-12-15 — PA-01 bilateral plan alignment evidence (docs-only); [`evidence/CBE_SUB_STI_P2_PA01_BILATERAL_PLAN_ALIGNMENT_2026-12-15.md`](evidence/CBE_SUB_STI_P2_PA01_BILATERAL_PLAN_ALIGNMENT_2026-12-15.md) @ `main` `08b4c5ebad493db199d77de481ad3426e86be392` |
| STI_P2_OWNER_PLAN_ADMISSION | 2026-12-15 — STI-OD-PLAN-ADMIT **PENDING_EFFECTIVE**; [`audits/stripe-integration/evidence/STI_P2_OWNER_PLAN_ADMISSION_RECORD.md`](audits/stripe-integration/evidence/STI_P2_OWNER_PLAN_ADMISSION_RECORD.md) (PR #2737) |
| SUB_P2_OWNER_PLAN_ADMISSION | 2026-12-15 — Owner Plan Admission record **SUB-OD-PLAN-ADMIT** (pending PR #2736); [`plans/subscription-management/SUB_P2_OWNER_PLAN_ADMISSION_RECORD.md`](plans/subscription-management/SUB_P2_OWNER_PLAN_ADMISSION_RECORD.md) |
| SUB_P2_PR_002_LIFECYCLE_INGRESS | 2026-12-21 — CBE lifecycle command ingress (flag-off default); [`CHANGE_RECORD_SUB_P2_PR_002_LIFECYCLE_INGRESS_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_002_LIFECYCLE_INGRESS_2026-12-21.md) |
| SUB_P2_PR_003_LEGACY_CREATE_BYPASS | 2026-12-21 — Legacy `POST billing/subscriptions` gated (410 → lifecycle ingress); [`CHANGE_RECORD_SUB_P2_PR_003_LEGACY_CREATE_BYPASS_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_003_LEGACY_CREATE_BYPASS_2026-12-21.md) |
| SUB_P2_PR_004_OUTBOX_UUID | 2026-12-21 — CBE subscription-changed outbox producer (UUID aggregateId; flag-off default); [`CHANGE_RECORD_SUB_P2_PR_004_OUTBOX_UUID_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_004_OUTBOX_UUID_2026-12-21.md) |
| SUB_P2_PR_010_ENTITLEMENT_BRIDGE | 2026-12-21 — EntitlementBridgeService effective decision path (shadow-first; flag-off default); [`CHANGE_RECORD_SUB_P2_PR_010_ENTITLEMENT_BRIDGE_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_010_ENTITLEMENT_BRIDGE_2026-12-21.md) |
| SUB_P2_PR_011_CPA_ASSIGN | 2026-12-21 — Conditional master catalog assign + billing/catalog assign convergence (`CPA_ASSIGN_PATH_UNIFIED` default off); [`CHANGE_RECORD_SUB_P2_PR_011_CPA_ASSIGN_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_011_CPA_ASSIGN_2026-12-21.md) |
| SUB_P2_PR_012_PRODUCT_GUARDS | 2026-12-21 — ProductLicenseGuard bridge wiring + expiresAt enforcement (`PRODUCT_GUARD_STRICT_MODE` default off); [`CHANGE_RECORD_SUB_P2_PR_012_PRODUCT_GUARDS_2026-12-21.md`](CHANGE_RECORD_SUB_P2_PR_012_PRODUCT_GUARDS_2026-12-21.md) |
| SUB_P2_PR_013_ENTITLEMENT_SHADOW_MIG | 2026-12-22 — Entitlement shadow compare worker + legacy productive-path retirement registry (`ENTITLEMENT_SHADOW_COMPARE` default off); [`CHANGE_RECORD_SUB_P2_PR_013_ENTITLEMENT_SHADOW_MIG_2026-12-22.md`](CHANGE_RECORD_SUB_P2_PR_013_ENTITLEMENT_SHADOW_MIG_2026-12-22.md) |
| STI_P2_PR_012_HYBRID_PM | 2026-12-21 — SetupIntent + Customer Portal provider APIs for SUB (STI-F010); [`CHANGE_RECORD_STI_P2_PR_012_HYBRID_PM_APIS_2026-12-21.md`](CHANGE_RECORD_STI_P2_PR_012_HYBRID_PM_APIS_2026-12-21.md) |
| STI_P2_PR_018_RECON_DLQ_PUSH | 2026-12-21 — F017 tier→flat recon parity, F018 primary outbox DLQ replay API, F020 admin push workflow; [`CHANGE_RECORD_STI_P2_PR_018_RECON_DLQ_PUSH_2026-12-21.md`](CHANGE_RECORD_STI_P2_PR_018_RECON_DLQ_PUSH_2026-12-21.md) |
| STI_P2_PR_022_CATALOG_VERIFY | 2026-12-22 — F005 manifest contract + dry-run; F023 account verify API; worker runtime alignment (non-prod); [`CHANGE_RECORD_STI_P2_PR_022_CATALOG_VERIFY_2026-12-22.md`](CHANGE_RECORD_STI_P2_PR_022_CATALOG_VERIFY_2026-12-22.md) |
| STI_P2_PR_016_SMART_RETRY_EVIDENCE | 2026-12-22 — F016 Smart Retry reliance + OPD-01 provider settlement evidence ingress (SUB sign-off gate); [`CHANGE_RECORD_STI_P2_PR_016_SMART_RETRY_EVIDENCE_2026-12-22.md`](CHANGE_RECORD_STI_P2_PR_016_SMART_RETRY_EVIDENCE_2026-12-22.md) |
| STI_P2_PR_010_DISCOUNT_PROJECTION | 2026-12-23 — F004 discount projection consumer + OPD-03 mapping + financial safety (`STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` default off); [`CHANGE_RECORD_STI_P2_PR_010_DISCOUNT_PROJECTION_2026-12-23.md`](CHANGE_RECORD_STI_P2_PR_010_DISCOUNT_PROJECTION_2026-12-23.md) |
| SUB_P2_PR_029_DISCOUNT_PROJECTION_COMMAND | 2026-12-23 — CBE discount projection command foundation (retroactive doc; merged #2896); [`CHANGE_RECORD_SUB_P2_PR_029_DISCOUNT_PROJECTION_COMMAND_2026-12-23.md`](CHANGE_RECORD_SUB_P2_PR_029_DISCOUNT_PROJECTION_COMMAND_2026-12-23.md) |
| SUB_P2_PR_030_DISCOUNT_LIFECYCLE | 2026-12-23 — Persisted discount lifecycle + commercial condition history (`DISCOUNT_LIFECYCLE_PERSISTED` default off); [`CHANGE_RECORD_SUB_P2_PR_030_DISCOUNT_LIFECYCLE_2026-12-23.md`](CHANGE_RECORD_SUB_P2_PR_030_DISCOUNT_LIFECYCLE_2026-12-23.md) |
<<<<<<< HEAD
| STI_P2_PR_024_STRIPE_TEST_MODE_HARNESS | 2026-12-23 — F024 Test Mode certification harness (plan-only default; `STRIPE_TEST_MODE_WRITE` gate); [`CHANGE_RECORD_STI_P2_PR_024_STRIPE_TEST_MODE_HARNESS_2026-12-23.md`](CHANGE_RECORD_STI_P2_PR_024_STRIPE_TEST_MODE_HARNESS_2026-12-23.md) |
=======
| SUB_P2_PR_031_DISCOUNT_STACKING | 2026-12-23 — Stacking/replacement fail-closed policy (`DISCOUNT_STACKING_POLICY_ENFORCED` default off); [`CHANGE_RECORD_SUB_P2_PR_031_DISCOUNT_STACKING_POLICY_2026-12-23.md`](CHANGE_RECORD_SUB_P2_PR_031_DISCOUNT_STACKING_POLICY_2026-12-23.md) |
>>>>>>> ab38b005f (feat(billing): SUB-P2-PR-031 fail-closed discount stacking policy)

## Scope (repository, confirmed)

| Surface | Path / evidence |
|---------|-----------------|
| Nest module | `backend/src/modules/billing/` |
| Stripe catalog & subscriptions | `BillingCatalogProduct`, `BillingSubscription`, migrations `20260715190000_*` |
| Vehicle registry → billing bridge | `vo5b-registry-billing-bridge.postgres.integration.spec.ts` |
| Master Admin billing UI | `frontend/src/master/` (billing navigation) |
| Entitlement migration registry | `entitlement-migration.registry.ts` + `entitlement-bridge.service.ts` + `entitlement-shadow-compare.worker.ts` (PH-B-BRIDGE/MIG; cohort + shadow flags default off) |
| P2 pinned mutation authority | `PricebookMutationAuthorityService` (`pg.PoolClient`, raw lock namespace) |
| P2 schema guard | migration `20261208110000_billing_pricebook_p2_integrity_atomicity` |
| P2 evidence | [`evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md`](evidence/P2_INTEGRITY_ATOMICITY_IMPLEMENTATION_2026-12-08.md) |
| Cutover bootstrap transition (repo-only, 2026-12-20) | [`evidence/BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md`](evidence/BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md) · [`../dsrg/evidence/BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md`](../dsrg/evidence/BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md) |

## Promotion gate

`AUTHORITY_ACTIVE` **not** claimed. Required before promotion: complete `CURRENT_STATE.md`,
Production billing reconciliation/scheduler completeness beyond the bounded P1R assessment,
contradictions/gaps ledger, complete validation command matrix, and mandatory detailed
registry section.