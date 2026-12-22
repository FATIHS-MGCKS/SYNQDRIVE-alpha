# HM-P8-D — Minimum safe simulator execution plan (HOLD)

| Field | Value |
|-------|-------|
| **Status** | **HOLD** — not authorized for execution in operational closeout |
| **Prerequisite deploy** | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` @ `20261221012452_v4994` |
| **Harness** | HM-P7 repository harness — [`evidence/HM_P7_CREDENTIALED_HARNESS_GATE.md`](../evidence/HM_P7_CREDENTIALED_HARNESS_GATE.md) |
| **Simulator** | High Mobility **free virtual VIN** simulator (no paid fleet activation) |

## Current production blocker (H-01)

Production host modes observed on 2026-12-22:

- `HM_HEALTH_APP_ENV=live`
- `HM_TELEMETRY_APP_ENV=live`

Default P8-D policy expects **sandbox-scoped** HM app credentials for credentialed E2E against shared production Postgres. **This plan includes no VPS env mutation steps.** Execution remains **HOLD** until Owner decisions below.

## Minimum scope (when authorized)

| Step | Action | Safety |
|------|--------|--------|
| 1 | Run repository **fixture** matrix (default CI) on release branch | No outbound |
| 2 | Opt-in credentialed harness locally or isolated runner with `HM_P7_CREDENTIALED_E2E_ENABLED=1` | Owner ack; `HM_NO_OUTBOUND_LIVE=true`; Stripe **TEST** only |
| 3 | Register **virtual VIN** via HM simulator; exercise register → MQTT/webhook → billing fixture legs per P7 matrix | Immutable test org; no production tenant mutation without allowlist |
| 4 | Record `CREDENTIALED_PASS` evidence template + `NOT_SUPPORTED_BY_SIMULATOR` catalog | No parity invention |
| 5 | **Defer** provider switch HM ↔ DIMO and Smartcar | Out of free-simulator scope |

**Explicit exclusions:** production deploy, env file edits on VPS, Stripe LIVE, paid HM activation, queue replay on production.

## Owner decisions required before execution

1. **Sandbox vs live HM app strategy** on production (or documented exception allowing live-outbound simulator with fences).
2. **Test org / tenant allowlist** for any production-database credentialed run (same-DB safety — HM-F-002).
3. **Coupled billing posture** confirmation (`STRIPE_ENVIRONMENT=test` on prod is observed; authorize HM activation billing leg exercise).
4. **Virtual VIN inventory** and cleanup / offboard policy after certification.
5. **Write authorization** separate from this read-only closeout (P8-D is not P8-B).
6. **Accept residual risk** for cohort C legacy HM mirror (count **1** per OWN-6) during simulator registration tests.

## Exit vocabulary target

Successful bounded execution → `HM_SIMULATOR_CERTIFIED_WITHIN_DECLARED_SCOPE` (not claimed until evidence PR merges). Until then platform remains `DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION`.