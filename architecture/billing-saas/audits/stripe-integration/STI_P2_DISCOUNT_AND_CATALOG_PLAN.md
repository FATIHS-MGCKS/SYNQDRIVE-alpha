# STI-P2 — Discount projection and catalog synchronization plan

**Package:** STI-PLAN-A03  
**Primary PRs:** STI-P2-PR-010 (discount), STI-P2-PR-022 (catalog — OPD-04 gated)  
**Findings:** STI-F004, STI-F005, STI-F023  
**Owner:** OD-003 (discount), OD-006 (catalog), OPD-03 (mappings), OPD-04 (prod activation gate)

## Discount projection (STI-F004)

STI maps SUB **commercial discount intent** → Stripe representation (coupon, credit note patterns per validated mapping table). SUB remains SSOT for intent, lifecycle, and renewal behavior.

### Mapping dimensions (verify in Stripe Test Mode before prod)

| Dimension | STI behavior |
|-----------|--------------|
| Percent / fixed / 100% | Supported only when mapping row exists in OPD-03 registry |
| Org-wide vs line-item | Scope field on projection command |
| One-time / time-limited / indefinite | `ends_at` / duration alignment |
| Modify while keeping same expiry | Idempotency key = `discountId + revision + endsAt` |

### Financial safety (binding)

- **Unsupported combination** → fail closed; no Stripe write; SUB receives structured failure.
- **Sync failure must not allow independent Stripe renewal charge** at full price without SUB decision: enforce via SUB hold on subscription update + Stripe invoice preview verification before period renewal (joint CAT-03 scenario); local status flag alone is **insufficient** (per operation requirements).
- **Drift detection:** reconciliation compares mapping table to Stripe coupon/subscription discount objects.

### Idempotency

Multiple modifications same expiry date: use monotonic `revision` from SUB command; Stripe update uses idempotency key; no-op if Stripe state already matches desired hash.

## Catalog synchronization (STI-F005, STI-F023)

- **DOCUMENTED_RELEASE_GATE:** production consumer activation requires **Owner OPD-04** — not a blocker for master planning or Test Mode dry-run.
- Sync **published** Pricebook releases only; immutable Stripe Price per version; protect existing customer subscriptions from silent price swaps.
- Volume vs graduated tiers: integrity checks against Pricebook tier model before Stripe Product/Price create.
- Worker runs on release event; reconciliation detects external Stripe catalog drift.

## Dependencies

- `CBE-GATE-SF1` complete
- SUB discount command contract stable
- Pricebook published-release gate (existing admitted plan)

## Evidence

- Contract tests + mocked Stripe for mapping matrix
- Genuine Test Mode: 100% discount subscription, renewal after expiry, failed projection (CAT-03 / joint matrix)