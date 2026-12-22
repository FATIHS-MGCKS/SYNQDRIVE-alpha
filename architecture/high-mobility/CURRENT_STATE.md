# CURRENT_STATE — High Mobility Integration

**Timestamp:** 2026-12-10 (Europe/Berlin). **Baseline:** `origin/main` @ `56bcba3e03bcf250a47e380f83aa08e2df97b7ed` (HM-P1 sealed). **P2-A in flight:** config contract validation, single-app feasibility gate, webhook header hardening — see [`evidence/HM_P2_P2A_IMPLEMENTATION_2026-12-10.md`](evidence/HM_P2_P2A_IMPLEMENTATION_2026-12-10.md).

## Executive summary

SynqDrive ships a **dual-app** High Mobility integration (Health + Telemetry) with OAuth REST fleet operations, MQTT V2 ingestion, and signed webhooks. Control-plane and persistence are **implemented**; full-telemetry **downstream routing is intentionally stubbed**. Sandbox safety is **not guaranteed** by defaults (`ENV` → `live`). Billing can be triggered on vehicle activation via the shared registry lifecycle outbox.

## Component hierarchy

- `HighMobilityModule` — controllers, fleet, registration, ingestion, routing stubs
- Workers — health polling scheduler, MQTT consumers (leader-guarded)
- Master Admin — `ConnectedVehiclesHub` (Overview / DIMO / HM / Smartcar-reserved); embedded `HighMobilityDataView` + `HighMobilityCompatibilityView` under HM subview; legacy `?view=high-mobility` redirects into hub (P6)

## Configuration reachability

See `evidence/CONTROL_PLANE.md` and `backend/src/config/high-mobility.config.ts`. Degraded mode when OAuth or MQTT incomplete.

## Persistence

HM-specific tables + enums; links to shared vehicle registry artifacts. Retention 14d/30d for sync logs (platform config).

## Jobs / schedulers

`hm-health-polling.scheduler.ts` — REST backfill when MQTT not driving freshness.

## API / UI consumers

72 admin/integration routes (`HTTP.tsv`); rental health consumes HM-related backend services indirectly.

## Failure / recovery

MQTT reconnect in base service; webhook HMAC fail-closed in production; messageId dedupe on streams.

## Confirmed invariants (repository)

- Webhook signature uses HMAC-SHA256 `sha256=` prefix when secret configured.
- `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` cannot be armed (throws).
- HM tenant access policy enforced on scoped admin mutations (unit-tested).

## Current limitations

- Telemetry routing does not call trip/health/battery pipelines (P5 negative tests lock boundary).
- HM-only `connectivityRuntime` projection is **implemented** on `main` (P5); credentialed fleet proof remains deferred (P8).
- No automated sandbox certification suite.

## Non-claims

- **NOT** production-validated, **NOT** sandbox-certified, **NOT** billing-impact verified on live HM.

## Open gaps

See `plans/P0_FINDINGS.md` and `contradictions/KNOWLEDGE_GAPS.md`.

## Change record (append)

| Date | Slice | Note |
|------|-------|------|
| 2026-12-14 | HM-P3 P3-A | Register HTTP delegates via `HighMobilityRegisterActivationService`; HM_ONLY routes through existing VO convergence port when canonical flag armed; PG gate `HM_P3A_REGISTER_CANONICAL_PG` — evidence [`evidence/HM_P3_P3A_IMPLEMENTATION_2026-12-14.md`](evidence/HM_P3_P3A_IMPLEMENTATION_2026-12-14.md) |
| 2026-12-14 | HM-P3 P3-B scope | Admission: exclusivity + cross-tenant identity PG tests — evidence [`evidence/HM_P3_P3B_SCOPE_2026-12-14.md`](evidence/HM_P3_P3B_SCOPE_2026-12-14.md) (#2708) |
| 2026-12-14 | HM-P3 P3-B impl | PG exclusivity + cross-tenant identity harness `HM_P3B_EXCLUSIVITY_IDENTITY_PG` — [#2713](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2713) `be703ebdb` — [`evidence/HM_P3_P3B_IMPLEMENTATION_2026-12-14.md`](evidence/HM_P3_P3B_IMPLEMENTATION_2026-12-14.md) |
| 2026-12-14 | HM-P3 P3-C scope | Admission: disconnect/switch/offboard identity + single outbox — [#2720](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2720) `ef8dbcf62` |
| 2026-12-15 | HM-P3 P3-C reviews | Independent tech + security PASS — [#2722](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2722) `f5f50b9e9` |
| 2026-12-15 | HM-P3 P3-C impl | PG disconnect/offboard + `UNLINKED` history — [#2725](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2725) `6d92068a0` |
| 2026-12-15 | HM-P3 P3-D scope | Legacy upgrade/rollback fixtures admission — [`evidence/HM_P3_P3D_SCOPE_2026-12-15.md`](evidence/HM_P3_P3D_SCOPE_2026-12-15.md) |
| 2026-12-16 | HM-P3 P3-D implementation | Legacy cohort PG + writer inventory — [`evidence/HM_P3_P3D_IMPLEMENTATION_2026-12-16.md`](evidence/HM_P3_P3D_IMPLEMENTATION_2026-12-16.md) |
| 2026-12-16 | HM-P3 P3-E implementation | Regression matrix pin + VO-5B P3D/P3E wiring — [#2765](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2765) `14620fc18` — [`evidence/HM_P3_P3E_IMPLEMENTATION_2026-12-16.md`](evidence/HM_P3_P3E_IMPLEMENTATION_2026-12-16.md) |
| 2026-12-17 | HM-P3 phase exit | `HM-P3_PHASE_EXIT=YES` — [#2773](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2773) `defb3fcba` — [`evidence/HM_P3_PHASE_EXIT_2026-12-17.md`](evidence/HM_P3_PHASE_EXIT_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-A scope | [#2774](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2774) — [`evidence/HM_P4_P4A_SCOPE_2026-12-17.md`](evidence/HM_P4_P4A_SCOPE_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-A implementation | [#2778](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2778) `c91d27cc6` — mapping contracts + shared normalizer — [`evidence/HM_P4_P4A_IMPLEMENTATION_2026-12-17.md`](evidence/HM_P4_P4A_IMPLEMENTATION_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-B scope | [#2782](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2782) `234dada29` — [`evidence/HM_P4_P4B_SCOPE_2026-12-17.md`](evidence/HM_P4_P4B_SCOPE_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-B independent reviews | [#2783](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2783) `d63e69ab3` — [`evidence/HM_P4_P4B_INDEPENDENT_TECHNICAL_REVIEW_2026-12-17.md`](evidence/HM_P4_P4B_INDEPENDENT_TECHNICAL_REVIEW_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-B implementation | [#2784](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2784) `5d33a2609` — [`evidence/HM_P4_P4B_IMPLEMENTATION_2026-12-17.md`](evidence/HM_P4_P4B_IMPLEMENTATION_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-C scope | [#2788](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2788) `a313625d8` — [`evidence/HM_P4_P4C_SCOPE_2026-12-17.md`](evidence/HM_P4_P4C_SCOPE_2026-12-17.md) |
| 2026-12-17 | HM-P4 P4-C independent reviews | [#2789](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2789) `3b00c0f9c` |
| 2026-12-18 | HM-P4 P4-C implementation | [#2790](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2790) `c1b68e208` — [`evidence/HM_P4_P4C_IMPLEMENTATION_2026-12-17.md`](evidence/HM_P4_P4C_IMPLEMENTATION_2026-12-17.md) |
| 2026-12-18 | HM-P4 P4-D scope | [#2793](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2793) `6844f76b1` — [`evidence/HM_P4_P4D_SCOPE_2026-12-18.md`](evidence/HM_P4_P4D_SCOPE_2026-12-18.md) |
| 2026-12-18 | HM-P4 P4-D independent reviews | [#2794](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2794) `0ac7b92de` |
| 2026-12-18 | HM-P4 P4-D implementation | [#2795](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2795) `0869dd304` — [`evidence/HM_P4_P4D_IMPLEMENTATION_2026-12-18.md`](evidence/HM_P4_P4D_IMPLEMENTATION_2026-12-18.md) |
| 2026-12-18 | HM-P4 P4-E scope | [#2796](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2796) `ded23034e` — [`evidence/HM_P4_P4E_SCOPE_2026-12-18.md`](evidence/HM_P4_P4E_SCOPE_2026-12-18.md) |
| 2026-12-18 | HM-P4 P4-E independent reviews | [#2797](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2797) `cb9588f4d` |
| 2026-12-18 | HM-P4 P4-E implementation | [#2799](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2799) `9be3f61e6` — [`evidence/HM_P4_P4E_IMPLEMENTATION_2026-12-18.md`](evidence/HM_P4_P4E_IMPLEMENTATION_2026-12-18.md) |
| 2026-12-18 | HM-P4 phase exit | [#2801](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2801) `91a6647c8` — [`evidence/HM_P4_PHASE_EXIT_2026-12-18.md`](evidence/HM_P4_PHASE_EXIT_2026-12-18.md) |
| 2026-12-18 | HM-P5 scope | [#2807](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2807) `4ea4a4429` — [`evidence/HM_P5_SCOPE_2026-12-18.md`](evidence/HM_P5_SCOPE_2026-12-18.md) |
| 2026-12-18 | HM-P5 independent reviews | [#2810](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2810) `22a13bff2` — [`evidence/HM_P5_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md`](evidence/HM_P5_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md) |
| 2026-12-18 | HM-P5 implementation | [#2814](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2814) `3170b4e5` — [`evidence/HM_P5_IMPLEMENTATION_2026-12-18.md`](evidence/HM_P5_IMPLEMENTATION_2026-12-18.md) |
| 2026-12-18 | HM-P5 phase exit | [#2816](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2816) `9ed375cb9` — [`evidence/HM_P5_PHASE_EXIT_2026-12-18.md`](evidence/HM_P5_PHASE_EXIT_2026-12-18.md); **`HM-P5_PHASE_EXIT=YES`** |
| 2026-12-18 | HM-P6 scope | [#2819](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2819) `3aacf9aaa` — [`evidence/HM_P6_SCOPE_2026-12-18.md`](evidence/HM_P6_SCOPE_2026-12-18.md) |
| 2026-12-18 | HM-P6 independent reviews | [#2820](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2820) `b42763a82` — [`evidence/HM_P6_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md`](evidence/HM_P6_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md) |
| 2026-12-18 | HM-P6 implementation | [#2821](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2821) `1cc80c343` — [`evidence/HM_P6_IMPLEMENTATION_2026-12-18.md`](evidence/HM_P6_IMPLEMENTATION_2026-12-18.md) |
| 2026-12-18 | HM-P6 phase exit | [#2823](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2823) `04c4b5140` — [`evidence/HM_P6_PHASE_EXIT_2026-12-18.md`](evidence/HM_P6_PHASE_EXIT_2026-12-18.md); **`HM-P6_PHASE_EXIT=YES`** |
| 2026-12-19 | HM-P7 scope | [#2826](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2826) `cd50125f4` — [`evidence/HM_P7_SCOPE_2026-12-19.md`](evidence/HM_P7_SCOPE_2026-12-19.md) |
| 2026-12-19 | HM-P7 independent reviews | [#2829](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2829) `4d164be73` — [`evidence/HM_P7_INDEPENDENT_TECHNICAL_REVIEW_2026-12-19.md`](evidence/HM_P7_INDEPENDENT_TECHNICAL_REVIEW_2026-12-19.md); cert HEAD `e2b625e75` |
| 2026-12-19 | HM-P7 implementation | [#2830](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2830) `35466fb67`; cert HEAD `4a616cd4c` — [`evidence/HM_P7_IMPLEMENTATION_2026-12-19.md`](evidence/HM_P7_IMPLEMENTATION_2026-12-19.md) |
| 2026-12-19 | HM-P7 phase exit | [#2836](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2836) `aee4dc8cf`; cert HEAD `023cfc6b5` — **`REPOSITORY_CERTIFIED_RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`** — [`evidence/HM_P7_PHASE_EXIT_2026-12-19.md`](evidence/HM_P7_PHASE_EXIT_2026-12-19.md) |
| 2026-12-19 | HM-P8-A preflight docs | [#2839](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2839) `6fcdac336`; cert HEAD `b67a9a072` — **`HM-P8-A_PREFLIGHT_DOCS=YES`** — [`evidence/HM_P8A_PREFLIGHT_COMPLETION_2026-12-19.md`](evidence/HM_P8A_PREFLIGHT_COMPLETION_2026-12-19.md); P8-B/C/D **not authorized** |
| 2026-12-22 | HM production deploy + P8-B/C closeout | Owner deploy @ `93b68c41` / `20261221012452_v4994`; live HM Health+Telemetry env; canonical HM-only flag **on**; **0** HM / **4** DIMO active links — [`evidence/HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md`](evidence/HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md), [`evidence/HM_P8C_DEPLOY_ATTESTATION_2026-12-21.md`](evidence/HM_P8C_DEPLOY_ATTESTATION_2026-12-21.md); vocabulary **`DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION`**; P8-D **HOLD** — [`plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md`](plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md) |
