# CBE-P3 — Migration and release strategy (design)

**No migrations executed in CBE-P3.**

## Compatibility

- Backward compatible APIs during dual-read Bridge phase.
- Webhook adapter behind ingress flag (design); old direct writes removed in cutover window only after T3.

## Rollout stages

| Stage | Scope |
|-------|--------|
| M0 | Contract + IAM slug registry in repo only |
| M1 | Lifecycle/outbox/adapter in staging + Test Mode |
| M2 | Bridge + guards (shadow mode) |
| M3 | Discount projection + fail-safe |
| M4 | UX surfaces + MA PM |
| M5 | Owner-authorized catalog consumer / production |

## Rollback

- Feature flags per stage (implementation time); revert adapter to read-only webhook logging if commands toxic.
- Financial safeguard: block charge-producing transitions when projection status `OUT_OF_SYNC`.

## Financial safeguards

- Preview invoices before discount activation and renewal.
- No automatic full-price charge on sync failure (OD-003).