# HM-F-002 evidence — deployment / configuration guards

**Finding:** No runtime guard preventing sandbox HM credentials against shared production-class databases.

**Epistemic:** **CONFIRMED** (negative search + config design), not merely INFERRED.

## Inspection method

Exhaustive repository search (P0 final seal) for:

- `HM_HEALTH_APP_ENV`, `HM_TELEMETRY_APP_ENV`, `highMobility`, `high-mobility` combined with `guard`, `sandbox`, `fail`, `bootstrap`, `validateConfig`
- Stripe-style sandbox guards (`billing-stripe-sandbox`) as analogue — **exists for Stripe**, not HM

## Results

| Guard type | HM-specific | Evidence |
|------------|-------------|----------|
| Boot-time fail if `ENV=live` on non-prod `NODE_ENV` | **Absent** | Only `high-mobility.config.ts` defaults `ENV` → `live` |
| Separate DB URL for HM sandbox | **Absent** | Single monolith `DATABASE_URL` |
| CI check HM env keys | **Absent** | No workflow grep for `HM_*_ENV=sandbox` |
| Feature flag “HM sandbox mode” | **Absent** | — |
| Billing sandbox isolation | **Partial** | Stripe sandbox matrix exists; **not** HM activation outbox |

## Related controls (do not substitute for HM env guard)

- `NODE_ENV=production` → webhook HMAC fail-closed if secret missing (HM-F-008)
- `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE` — opt-in live DELETE (HM-F-014)
- Tenant scoping on HM admin mutations (policy unit tests)

## Conclusion

HM-F-002 remains **HIGH** severity for sandbox fleet certification; isolation is operator-configuration-dependent only.