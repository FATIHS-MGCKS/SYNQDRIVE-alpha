# PRS-U-P4-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P4-008 |
| Branch | `cursor/prs-u-p4-008-pg-roundtrip-95a5` |
| Base (dispatch) | `main` @ `8fee6883d8de273213592ab2ffae97f3a7dc8e05` (#2934 merge) |
| Merge | `983e53747dc08600c6e89a349c51f109db8a041a` · certified HEAD `2a0433fb06f1723b96fed670db8bb19d61477938` |
| Owner OD | PRS-OD-019 |
| PR | [#2936](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2936) |
| Status | **MERGED** (fold attestation into PRS-U-P5-001 post-merge reconcile) |
| Scope tier | T0 — disposable PG round-trip integration spec + prospects testing helper (unchanged env gate) |

## Scope delivered

| Item | Detail |
|------|--------|
| Integration | `prospects-research-csv-roundtrip.postgres.integration.spec.ts` — seed v1.1 fixture → preview → confirm → export → parse → re-import (preview/confirm) |
| Identity | `export_record_ref` stable across export and re-import (`ADMITTED_CREATE` then `ADMITTED_UPDATE` same `prospectId`) |
| Field survival | Subset assert per [`FIELD_MAPPING_MATRIX.md`](../FIELD_MAPPING_MATRIX.md) on normalized CSV columns (no undocumented loss within asserted keys) |
| Deferred close | **PRS-DV-002** engineering acceptance in CI opt-in path; **PRS-F-026** noted in-progress — not CLOSED until CI + review gate |
| Folded reconciliation (#2934 post-merge) | Local ledger `PRS-P4-U007-MERGED` + `PRS-P4-U008` IN_PROGRESS; U007 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| PG gate | Existing `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1` + loopback `prs_p3_*` (`prospects-disposable-pg.helper.ts`); default `npm test` skips without env |

## Normalization deltas (documented)

Full 46-column equality uses parser `normalized` objects; nullable empty CSV cells round-trip as `null`. Phone values remain E.164 after first import (`+4930123456789`). Fleet / booking verbatim fields not in the assert subset may differ when re-imported through export projection — subset keys cover admitted CRM + research identity columns exercised by the v1.1 valid fixture.

## Out of scope

P5 import UI, BullMQ worker, new HTTP routes, deploy, production verification.

## Validation (local)

```bash
cd backend && npx prisma generate && npx prisma validate
cd backend && npx jest \
  src/modules/prospects/prospects-research-csv-roundtrip.postgres.integration.spec.ts \
  src/modules/prospects/prospects-import-batch.postgres.integration.spec.ts \
  --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

Optional disposable PG:

```bash
PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u008_local?schema=public \
  npx jest prospects-research-csv-roundtrip.postgres.integration --runInBand
```

Reconcile admission (pre-merge): [`07f2a3d3-0ddc-4895-babc-375171334b75.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/07f2a3d3-0ddc-4895-babc-375171334b75.json). P5 fold admission: [`8112847e-7efd-47e0-a415-522cda512f34.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/8112847e-7efd-47e0-a415-522cda512f34.json) (`ledger_base_sha` = `983e53747dc08600c6e89a349c51f109db8a041a`).

## Independent review

Grok 4.7 **PASS** — Library [`docs/prs-u04008-final-independent-review-grok47-rr2.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u04008-final-independent-review-grok47-rr2.md); §30.7 https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2936#issuecomment-8111355467

## i18n

No user-facing product copy (Master Admin backend only). No translation keys added.