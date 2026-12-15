# STI-P2 — Discount projection and catalog synchronization plan

**Package:** STI-PLAN-A03  
**Primary PRs:** STI-P2-PR-010 (discount), STI-P2-PR-022 (catalog implementation; OPD-04 prod activation only)  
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

See **`STI_P2_PROVIDER_FINANCIAL_SAFETY.md`** (MP-F03): enforceable provider-side controls (`pause_collection`, void/remediation, pre-renewal deadlines, explicit failure states). Invoice preview and SUB hold alone are **not** sufficient.

- **Unsupported combination** → fail closed; no Stripe write; SUB receives structured failure.
- **Drift detection:** reconciliation compares mapping table to Stripe coupon/subscription discount objects.

### Idempotency

Multiple modifications same expiry date: use monotonic `revision` from SUB command; Stripe update uses idempotency key; no-op if Stripe state already matches desired hash.

## Catalog synchronization (STI-F005, STI-F023)

- **STI-F005** (`DOCUMENTED_RELEASE_GATE`): gates **production catalog consumer activation** only (OPD-04). Does **not** block PR-022 implementation, contract tests, dry-run manifests, mocked tests, or isolated Test Mode prep (writes still need separate Owner auth).
- **STI-F023**: account ID configuration, environment documentation, and verification flow — primary ownership **PR-022** (+ partial **PR-001** `.env.example`).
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