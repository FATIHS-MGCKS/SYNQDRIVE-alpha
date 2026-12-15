# STI-P2 — Migration, release, and rollback plan

**Package:** STI-PLAN-A08

## Schema evolution

- Backward-compatible migrations: mapping tables, dedup keys, mirror columns, `aggregateId` remediation
- Feature flags for adapter, projection, catalog sync independently

## Data integrity preflight (before prod)

- Reconcile existing subscription ↔ Stripe id mappings
- Historical invoices: preserve read-only archive; no destructive backfill without Owner sign-off
- Customer price protection during catalog sync

## Release sequencing

1. PR-001 config pin (low risk)
2. PR-002 ingest (shadow dedup optional)
3. PR-003 SF1 + flags
4. Parallel provider features after SF1 cert
5. PR-024 Test Mode certification on release candidate branch
6. Owner **separate** authorization for production + live Stripe

## Rollback limitations

- External Stripe mutations (coupons, prices, subscriptions) may require compensating Stripe API calls — document per PR rollback section
- Adapter rollback via flag preferred over data delete

## Production readiness criteria

- SF1 certified
- Test Mode bundle PASS
- Exact-head CI including P2B.5 success on release SHA
- No automatic production activation from merge

## Preserved admitted plans

Pricebook, Dashboard, Billing KPI, IAM plans unchanged — STI release notes cross-link only.