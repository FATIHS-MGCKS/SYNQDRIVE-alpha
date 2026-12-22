# STI-P2-PR-016 — Stripe Smart Retry observation + OPD-01 provider evidence

**Date:** 2026-12-22  
**Phase:** PH-5-DUN  
**Baseline:** `main` @ `6d81025b3ffe7bf43d2808331e2ea082ddbf40aa` (CBE-GATE-SF1 certified)  
**Predicates:** OWNER_PLAN_ADMISSION EFFECTIVE; CBE-GATE-SF1 certified

## Deliverables

| Finding | Implementation |
|---------|----------------|
| STI-F016 | Documented Stripe Smart Retry as sole automatic retry authority; no STI dunning scheduler |
| OPD-01 ingress | `stripe-opd01-provider-evidence.ts` + lifecycle adapter → `MarkPastDue` / `ClearPastDue` (SUB grace engine on main) |
| Runtime flags | `STRIPE_OPD01_PROVIDER_EVIDENCE_ENABLED` (default on; set `false` to disable evidence fanout only) |

## Acceptance

- ACC-F016-SMART-RETRY-EVIDENCE — `domain/stripe-opd01-provider-evidence.spec.ts`
- ACC-JA-STI-06 — `sti-ja-sti-06-opd01-provider-evidence.acceptance.spec.ts`

## SUB sign-off

**Required before merge** (peer dependency per `STI_P2_SUB_DEPENDENCY_AND_OWNERSHIP_CONTRACT.md`).

## Rollback

Set `STRIPE_OPD01_PROVIDER_EVIDENCE_ENABLED=false` or disable lifecycle adapter per PR-003 rollback.

## Prohibitions respected

No local dunning scheduler; no product suspension; no SUB/PDI bilateral edits; no Stripe test/live mutations; no production deploy.