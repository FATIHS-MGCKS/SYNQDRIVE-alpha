# CBE-P3 — SUB master plan handoff

**For:** SUB-P2 master planning (not admitted).

## Approved commercial policy alignment (SUB)

**OPD-01 — Dunning & grace (14 days):** SUB owns grace-period state, notifications (days 0/3/7/12/14), Entitlement Bridge inputs, suspension/reactivation after day 14, billing/remediation access during grace.

**OPD-02 — Free-license governance:** SUB + IAM enforce grants (fail-closed delegation limits), MFA, audit, expiry; Bridge distinguishes 100% discount contract vs free-license vs trial vs internal/test.

## Scope owned by SUB

- `SubscriptionLifecycleService` command authority (OD-005).
- **EntitlementBridgeService** + conditional product activation (OD-001/002).
- Commercial discount commands and financial previews (OD-003).
- Pricebook consumption in assign/pricing (existing + F-020).
- Master + org billing UX coherence (F-004–008, F-010, F-021–022).
- Integration with IAM granular slugs (OD-007) — enforcement server-side.
- Application E2E (SC matrix); perf remediation (F-010).

## Prerequisites

- **`CBE-GATE-SF1`** complete — implement lifecycle ingress + outbox v1 payloads.
- Contract SSOT: SUB owns `contracts/cbe` type generation; STI reviews.
- Lifecycle/outbox contract with STI (Phase A).
- Commercial policies **OPD-01/02** approved — implement semantics in master plan; numeric delegation limits remain fail-closed.

## Parallel safe (after Phase A)

- UI refresh, query cache, drawer consistency.
- Bridge implementation with shadow compare.

## Certification

- Playwright/application E2E T2 + coordinated T3 with STI.

## Shared components (coordinate with STI)

- Lifecycle DTOs, discount projection commands, PM API contracts — **SUB owns** commercial validation rules.

**SUB_MASTER_PLAN_HANDOFF_READY:** YES