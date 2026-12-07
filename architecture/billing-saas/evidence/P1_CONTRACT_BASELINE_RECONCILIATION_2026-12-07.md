# P1 contract — baseline and P0 reconciliation

| Field | Value |
|-------|-------|
| Date (Europe/Berlin) | 2026-12-07 |
| Audit baseline SHA | `1f8e09136a367354eb57c309d3b20152e50e30f5` |
| `origin/main` at reconciliation | `8e46a6e24f26c6027d2e60b2f1221fbfdb4852f0` |
| Billing code delta baseline→main | **none** (`backend/src/modules/billing`, `frontend/.../billing`, `backend/prisma`) |

## P0 findings (24) — evidence quality

| Class | IDs |
|-------|-----|
| Runtime Playwright (3 projects) | RC-1, RC-2, RC-3, RC-4, RC-5, RC-6, RC-7, S-2, S-3, i18n |
| Disposable PostgreSQL probe | RC-8, RC-9, RC-10, RC-11, RC-13, RC-15, partial RC-5/6 |
| Static code only | RC-12, RC-14, S-1, S-4, S-5, S-6, S-7, S-8, S-9 |

**RC-14:** not runtime-executed; P4 mandatory integration test required before CERTIFIED.

**Stripe lifecycle:** publish→catalog sync **not** observed in production (not configured assessment NOT_STARTED); contract defines target outbox path (S-7).

## Owner decision conflicts

| Conflict | Resolution |
|----------|------------|
| Superseded `docs/ui/master-admin-canonical-billing-blueprint.md` §8.2 archive-only, no delete | OWN-01 supersedes for **never-published** drafts; blueprint remains historical |
| Blueprint “archive if usageCount>0 blocked” | Stricter **full reference matrix** in contract; blueprint rule retained as minimum UI intent |
| `PRICE_VERSION_PUBLISH_500` evidence “FOR UPDATE” | **Superseded by contract:** `pg_advisory_xact_lock(hashtext(priceBookId))` in `pricebook.service.ts` is canonical; same book-scope exclusivity |
| `docs/billing/billing-target-domain.md` SynqDrive→Stripe push | Aligned with OWN-08/09; contract adds tiered parity + outbox |
| Rental “Pricing & Deposits” registry row | Unchanged boundary; no conflict |

No binding authority **blocks** OWN-01–12. No silent override applied.

## PR #2543 ledger reconciliation

| Fact | Status |
|------|--------|
| PR #2543 merged on `main` | **MERGED** (per evidence doc) |
| PROGRESS_LEDGER row `BILLING-PRICEBOOK-PUBLISH-2543` status OPEN | **Stale** — append closure attestation in this PR |
| Regression 7/7 | Required preserved in P2+ |

## Missing evidence to produce in implementation

- RC-14 assign DRAFT integration test (P4)
- Production PR-1..PR-6 assessment (P7)
- Stripe sandbox tiered parity vectors (P5)
- Real Stripe `prices.retrieve` in validate (P5)

## Contract artifacts

See [`../contracts/README.md`](../contracts/README.md).