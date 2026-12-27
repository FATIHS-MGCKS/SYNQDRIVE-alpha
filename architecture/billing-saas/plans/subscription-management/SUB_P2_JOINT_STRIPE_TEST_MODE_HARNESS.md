# SUB-P2-PR-052 — Joint STI/SUB Stripe Test Mode and F.S Mobility scenario harness

**Phase:** PH-E-ACC  
**Findings:** SUB-F-030, SUB-F-027  
**Joint acceptance:** JA-OBS-001 (symptom class), contributes to JA-OBS-011 rollup via PR-053  
**STI peers:** STI-P2-PR-010, STI-P2-PR-016, STI-P2-PR-024

## Purpose

Composable **admission-gated** harness scaffolding that:

1. Reuses STI-P2-PR-024 Stripe Test Mode certification (`plan` / `validate-config` / `execute` modes).
2. Registers **F.S Mobility OBS-001 symptom-class** replay steps for an **isolated test org** (not production mutations).
3. Fails closed on **CAT-03** production org targeting and on **T3 financial-truth** claims without Owner test admission.

## Authorization gates

| Gate | Harness default (CI) | T3 execute |
|------|----------------------|------------|
| `OWNER_PLAN_ADMISSION` | Assumed for SUB-P2 implementation PRs | Same |
| `STRIPE_TEST_ADMISSION_REQUIRED` | Documented; env `STRIPE_TEST_ADMISSION` unset | Affirmative `STRIPE_TEST_ADMISSION` |
| Stripe Test Mode writes | Denied | `STRIPE_TEST_MODE_WRITE` + `sk_test_*` only |
| Production F.S Mobility org `faa710c9-6d91-4079-a7d5-91fdccdec14a` | **Blocked** for mutations | **Blocked** (T5 read-only is separate Owner activity) |

**No live Stripe in default CI.** Automated tests use noop network ports.

## Code layout

| Path | Role |
|------|------|
| `backend/src/modules/billing/test-mode/joint-acceptance.harness.ts` | Orchestrator + evidence seal |
| `backend/src/modules/billing/test-mode/joint-acceptance.authorization.ts` | Admission + org safety guards |
| `backend/src/modules/billing/test-mode/fs-mobility-scenario.registry.ts` | OBS-001 isolated replay registry |
| `backend/src/modules/billing/test-mode/joint-acceptance.acceptance.spec.ts` | T1 gate + stub runner tests |
| `backend/scripts/cert/stripe-test-mode/**` | STI-P2-PR-024 peer harness (read-only compose) |

## Running (local / Owner-armed)

```bash
# CI-safe plan composition (no network)
cd backend && npm test -- --testPathPattern=joint-acceptance.acceptance

# Owner T3 execute (manual — not CI default): requires sk_test_*, STRIPE_TEST_ADMISSION, STRIPE_TEST_MODE_WRITE
# Automated live Stripe steps remain LIVE_NOT_AUTOMATED in harness v1 — follow STI scenario playbooks
```

## Evidence tiers

| Tier | What PR-052 delivers |
|------|----------------------|
| **T1** | Registry completeness, admission denials, plan-mode bundle seal |
| **T2** | Via SUB-P2-PR-050 Playwright (referenced in scenario registry) |
| **T3** | Requires armed admission + STI cert execute path; not claimed by merge alone |
| **T5** | Production F.S Mobility read-only — **out of scope** for harness mutations (OD-OPEN-02) |

## Rollback

Remove `backend/src/modules/billing/test-mode/**` harness files; no production runtime wiring.