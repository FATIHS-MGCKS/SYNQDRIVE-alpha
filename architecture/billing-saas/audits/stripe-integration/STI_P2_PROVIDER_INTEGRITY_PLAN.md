# STI-P2 — Provider integrity and identity plan

**Package:** STI-PLAN-A01  
**Primary PRs:** STI-P2-PR-001  
**Findings:** STI-F001, STI-F008, STI-F019

## Stripe SDK and API version policy

- **Pin** `apiVersion` in `getStripeClient` to the version validated against webhook endpoint configuration and Pricebook catalog objects.
- **Do not** bump version solely because a newer Stripe release exists; require changelog diff, contract test pass, and Owner-noted rollback plan.
- Document **webhook endpoint API version** alignment (Dashboard config captured in runbook — not inventable from repo alone per STI-F001 uncertainty).
- Lockfile `stripe@17.x` remains; exported `ApiVersion` must match pin.

## TEST/LIVE isolation (STI-F019)

- Separate secrets: `STRIPE_SECRET_KEY`, webhook secrets per environment.
- Startup validation: refuse boot if TEST key fingerprint matches LIVE allowlist patterns (or equivalent env guard).
- Customer and subscription mappings include `environment` dimension; reconciliation must not cross environments.

## Customer identity (STI-F008)

- Enforce **one Stripe customer per org** (or documented exception table) with unique index on `(orgId, environment)`.
- Idempotent **customer provisioning** via idempotency keys on create.
- Race protection: transactional upsert on mapping table; retry on unique violation.

## Configuration validation

- Fail-closed startup checks: required keys, webhook secret presence, API version pin, Redis/BullMQ for dedup when enabled.
- Safe **upgrade/rollback:** feature flag to fall back to previous pin only when webhook version compatible (document incompatibility).

## Acceptance

- Unit tests for client factory and env validator.
- Integration test: duplicate customer create does not duplicate Stripe customers (mocked).
- Evidence tier: MOCKED_INTEGRATION minimum; Test Mode customer create in PR-024 bundle.