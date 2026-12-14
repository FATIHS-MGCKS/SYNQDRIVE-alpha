# CBE-P2 — Runtime evidence requirements

## Evidence tiers

| Tier | Allowed in CBE-P2 | Purpose |
|------|-------------------|---------|
| **E0 — Static/code** | YES (completed) | STI/SUB audits |
| **E1 — Mocked CI** | Future impl | Fast regression |
| **E2 — Stripe Test Mode** | Future; **not executed** | JA matrix billing truth |
| **E3 — Production read-only** | **NO** (not authorized this op) | Baseline symptoms OBS-001 |

## Mandatory future captures (E2)

1. Webhook delivery log + local DB snapshot after SUBSCRIPTION_CHANGED (RCG-001).
2. Coupon attach on discount activate (RCG-003).
3. SetupIntent success + `BillingPaymentMethod` mirror (RCG-004).
4. Invoice `invoice.paid` → mirror + PDF URL (RCG-005).
5. Cancel at period end → entitlement check per Owner policy (RCG-002/006).

## Distinctions preserved

- **STI-F024 / SUB-F-030:** Production symptoms cited from Owner observation; **not** re-verified on VPS this phase.
- **STI P2B.5 on `b47f8acd`:** Full 22-job gate **not** certified SUCCESS at merge (see predecessor admission).

**REAL_STRIPE_TEST_MODE_EVIDENCE_STATUS:** **NOT_COLLECTED** (by design).

**Joint acceptance alignment:** Per-scenario tiers **T0–T5** in `CBE_P2_JOINT_ACCEPTANCE_MATRIX.md` — not all scenarios require Stripe Test Mode.