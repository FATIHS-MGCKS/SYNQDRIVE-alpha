# HM P0 findings register (`HM-F-xxx`)

Operation: `SYNQDRIVE_HIGH_MOBILITY_P0_COMPREHENSIVE_AS_IS_AUDIT` (+ final seal). Severity: **CRIT** / **HIGH** / **MED** / **LOW** / **GAP**. Epistemic: **CONFIRMED** / **INFERRED** / **HYPOTHESIS** / **EVIDENCE_GAP** in Evidence column.

| ID | Sev | Summary | Evidence | Phase |
|----|-----|---------|----------|-------|
| HM-F-001 | CRIT | Default HM `ENV` is `live` when unset for both app containers | CONFIRMED — `high-mobility.config.ts` | HM-P2 |
| HM-F-002 | HIGH | No runtime guard preventing sandbox HM credentials on shared DB | CONFIRMED — `HM_F_002_GUARD_INSPECTION.md` | HM-P2 |
| HM-F-003 | GAP | Pricing/activation pages Owner-cited; agent partial pin — commercial rules not fully pinned | EVIDENCE_GAP — `PROVIDER_CONTRACT_PIN_2026-12-09.md` | HM-P1 |
| HM-F-004 | HIGH | Full telemetry routing is stub-only (no trip/health/battery consumers) | `high-mobility-telemetry-routing.service.ts` | HM-P5 |
| HM-F-005 | MED | HM telemetry lacks ClickHouse/historical mirror (unlike DIMO) | VDC `REPOSITORY_AUDIT.md`, data plane | HM-P4 |
| HM-F-006 | MED | `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` default **false** — dual registration paths remain | `vehicle-registration-convergence.config.ts` | HM-P3 |
| HM-F-007 | HIGH | Sandbox commercial risk: `VEHICLE_ACTIVATED` outbox → quantity billing; `retroactiveAuthorized` is **intended** event-time gate, not a billing defect | CONFIRMED path — `HM_F_007_BILLING_PRECISION.md` | HM-P1/P2 |
| HM-F-008 | HIGH | Webhook signature verification skipped in non-production when secret missing | `high-mobility-webhook.service.ts` | HM-P2 |
| HM-F-009 | MED | Dual app containers double credential/webhook/MQTT operational burden | `high-mobility.config.ts` | HM-P1 |
| HM-F-010 | MED | VDC Phase 1 connectivity runtime is DIMO-centric; HM-only lacks `connectivityRuntime` | `vehicle-device-connectivity/providers/high-mobility/REPOSITORY_AUDIT.md` | HM-P5 |
| HM-F-011 | HIGH | Trip FSM / DIMO segments not fed by HM ignition/location routing | telemetry routing stubs | HM-P5 |
| HM-F-012 | GAP | Production VPS HM audit not performed (`PRODUCTION_ACCESS_UNAVAILABLE`) | `AUDIT_MANIFEST.md` | HM-P8 |
| HM-F-013 | HIGH | No credentialed automated HM sandbox integration test in CI | `TEST_MATRIX.md` | HM-P7 |
| HM-F-014 | HIGH | Live HM fleet DELETE on org offboarding when `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE=1` | organizations offboarding module | HM-P2 |
| HM-F-015 | MED | `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` fatal if enabled — config landmine | `vehicle-registration-convergence.config.ts` | HM-P1 |
| HM-F-016 | MED | MQTT broker host defaults to `mqtt-v2.high-mobility.com` without `ENV` coupling | `high-mobility.config.ts` | HM-P2 |
| HM-F-017 | LOW | Legacy single webhook path routes to health app only | `high-mobility-webhook.controller.ts` | HM-P6 |
| HM-F-018 | LOW | Master UI lacks explicit sandbox/live environment indicator | `FRONTEND.md` | HM-P6 |
| HM-F-019 | MED | Nine-locale coverage for HM Master strings incomplete / hardcoded inventory debt | i18n inventory | HM-P6 |
| HM-F-020 | LOW | No frontend unit tests for HM Master views | `TEST_MATRIX.md` | HM-P7 |
| HM-F-021 | MED | Registry module was `NOT_STARTED` before this audit — no prior canonical HM authority | registry row | **closed in PR** |
| HM-F-022 | GAP | MQTT/stream schemas not pinned; OpenAPI partial pin in repo evidence only | `PROVIDER_CONTRACT_PIN_2026-12-09.md` (fleet/oauth/eligibility SHA-256) | HM-P1 |
| HM-F-025 | HIGH | Webhook reads deprecated `x-hm-signature` header, not `X-HM-Signature-256` | CONFIRMED — `WEBHOOK_CONTRACT_INVESTIGATION.md` | HM-P2 |
| HM-F-026 | HIGH | `X-HM-Delivery` not persisted; no webhook replay/idempotency layer | CONFIRMED — same | HM-P2 |
| HM-F-027 | HIGH | Webhook DTO/handler use legacy flat payload vs documented nested `fleet_clearance_changed` | CONFIRMED shape drift — same | HM-P2 |
| HM-F-028 | MED | No automated regression tests for HM webhook signature/delivery contract | CONFIRMED absence — `TEST_MATRIX.md` | HM-P7 |
| HM-F-023 | MED | V2B PR9A production readiness attestation **NOT_EXECUTED** | vehicle-onboarding evidence | HM-P8 |
| HM-F-024 | LOW | 915-path FILE_CENSUS includes historical/architecture noise | MITIGATED — `ACTIVE_RUNTIME_INVENTORY.md` | HM-P6 |

## Hypotheses (not promoted to defects)

| ID | Statement | Needed evidence |
|----|-----------|-----------------|
| HM-H-001 | Sandbox MQTT topics always embed `sandbox` segment for SynqDrive snippets | HM console export + HM-P7 replay |
| HM-H-002 | Production deploy currently runs HM with `ENV=live` on both apps | Production read-only config audit HM-P8 |

## Decision register linkage

Owner/proposed decisions: `decisions/DECISION_REGISTER.md` and provider doc `HM-DEC-P1-*` in `PROVIDER_CONTRACT.md`.