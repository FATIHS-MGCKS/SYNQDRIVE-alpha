# STI-P2 — Stripe Test Mode certification evidence bundle

**PR:** STI-P2-PR-024  
**Schema:** `sti.stripe-test-mode-cert.v1`  
**Harness:** `backend/scripts/cert/stripe-test-mode/`

## Run modes

| Mode | CLI flag | Stripe network | Write authorization |
|------|----------|----------------|---------------------|
| `plan` | `--plan` (default) | **No** | Not required |
| `validate-config` | `--validate-config` | **No** | Not required; rejects `sk_live_*` |
| `execute` | `--execute` | Live automation **not enabled in v1** | Requires `STRIPE_TEST_MODE_WRITE` + `sk_test_*` |

```bash
cd backend && npm run cert:stripe-test-mode:plan
cd backend && npm run cert:stripe-test-mode:validate-config
```

Owner-authorized execute (playbook placeholder until live steps ship):

```bash
STRIPE_TEST_MODE_WRITE=1 \
STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN=<owner-token> \
STRIPE_SECRET_KEY=sk_test_*** \
npx ts-node -r tsconfig-paths/register scripts/cert/stripe-test-mode/stripe-test-mode-cert.cli.ts --execute --json
```

## Scenario registry

Mandatory joint scenarios **JA-STI-01..10** are registered in `stripe-test-mode-cert.scenario-registry.ts` and aligned with `STI_P2_TEST_AND_ACCEPTANCE_MATRIX.md`.

## Evidence fields

| Field | Description |
|-------|-------------|
| `bundleId` | UUID for the certification run |
| `recordedAtUtc` | ISO-8601 timestamp |
| `evidenceSha256` | SHA-256 over bundle body (immutable attestation) |
| `authorization.writeAuthorized` | Derived from `STRIPE_TEST_MODE_WRITE` + `sk_test_*` guard |
| `authorization.liveStripeCallsAttempted` | Outbound port counter (0 in CI / plan-only) |
| `ownerReservationTokenSha256Prefix` | First 16 hex chars of SHA-256 when `STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN` set |
| `scenarios[].stripeRequestIds` | Redacted `req_***REDACTED***` placeholders until live run collects headers |
| `scenarios[].stripeObjectIds` | Named slots with `cus_***REDACTED***` style values |

## Prohibitions

- No `sk_live_*` keys in harness paths.
- `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` default remains **off**; certification does not arm financial flags.
- CI executes **ACC-F024-TM-BUNDLE** only (plan/validate-config); no Stripe API mutations.