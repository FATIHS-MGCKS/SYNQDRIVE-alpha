# STI-A01 — Configuration, SDK and environment isolation

**Baseline:** `e7adf101c` | **Findings:** STI-F001, STI-F022, STI-F023, STI-F019 (env authority)

## Installed SDK (lockfile-verified)

| Source | Value |
|--------|-------|
| `backend/package.json` | `"stripe": "^17.7.0"` |
| `backend/package-lock.json` → `node_modules/stripe.version` | **17.7.0** (resolved) |
| `backend/node_modules/stripe/cjs/apiVersion.js` → `exports.ApiVersion` | **2025-02-24.acacia** (SDK default when `apiVersion` omitted) |

## Client construction

```16:17:backend/src/modules/billing/stripe-client.util.ts
    stripeSingleton = new Stripe(key, { typescript: true });
```

- **No explicit `apiVersion` option** → client uses SDK bundled default above.
- Singleton keyed first resolved secret (`getStripeClient`).

## Environment / livemode

- Resolution: `resolveStripeEnvironment` / `StripeEnvironmentService` (`backend/src/shared/stripe/`).
- Webhook ingress calls `assertWebhookLivemode` → `assertStripeWebhookLivemodeMatchesRuntime` (`stripe-environment.util.ts:160-171`).
- Mismatch throws `StripeEnvironmentViolationError` (not `HttpException`) — see STI-F019.

## Negative paths (code)

- Missing secret → `getStripeClient` returns `null`; routes return **501** when Stripe required.
- Invalid webhook signature → `BadRequestException` (`stripe-webhook.service.ts:79-84).

## Pricebook catalog consumer gate (cross-ref STI-A03 / F005)

- `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED === 'true'` required (`billing-stripe-catalog-v2-consumer.ts:21-24`).

## Verification level

**CODE_TRACED** + lockfile read. Dashboard webhook API version **not** in repository.

## Runtime gaps

Production mapping/account verification; live webhook HTTP status mapping for env violations.