# STI P1 — Baseline and environment

## Repository baseline

| Field | Value |
|-------|-------|
| LATEST_MAIN_SHA | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` |
| AUDIT_BASELINE_SHA | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` |
| Production deploy SHA | **UNVERIFIED** (no new production access) |

## Stripe SDK and API version

| Component | Observed |
|-----------|----------|
| npm `stripe` | `^17.7.0` (`backend/package.json`) |
| Client construction | `new Stripe(key, { typescript: true })` — **no explicit `apiVersion` pin** |
| Effective API version | SDK default (documented as ~`2025-02-24.acacia` at audit time; **version-specific doc not re-fetched** in P1) |

## TEST / LIVE separation

- Keys sourced from environment (`STRIPE_SECRET_KEY`, webhook secrets per mode).
- Webhook handler validates `livemode` against configured mode (mismatch → HTTP 500 — see STI-F019).
- Catalog mappings support `stripeMode` + account id verification flags; **`STRIPE_ACCOUNT_ID` not documented in `.env.example`** (STI-F023).

## Startup when unconfigured

- Stripe optional at boot: warn + HTTP **501** on billing Stripe APIs; webhooks **400** / not configured — not fail-closed process exit (STI-F022).

## Environment isolation verdict

**PARTIAL** — mode separation exists in code paths reviewed, but unpinned API version, incomplete mapping verification, and non-fail-closed boot increase cross-environment and drift risk. **Production mapping state UNVERIFIED.**
