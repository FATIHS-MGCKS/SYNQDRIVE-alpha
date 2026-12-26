# PRS-U-P4-006 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P4-006 |
| Branch | `cursor/prs-u-p4-006-f529` |
| Base | `main` @ `b7cc85905262a6bd4896683eff3b87434c0c1d1e` (#2929 merge) |
| Owner OD | PRS-OD-002 (research CSV / durable identity) |
| PR | [#2930](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2930) |
| Merge | `3e12d6343e8d39ae186fbf733e68ae15bf0d3e9e` · certified HEAD `cef2e0f438fde4ccc27c1823402a8faf5ffa588a` |
| Status | **MERGED** (fold attestation into PRS-U-P4-007 #2930 post-merge reconcile) |
| Scope tier | T0 — backend research CSV export HTTP + formula-injection serialization |

## Scope delivered

| Item | Detail |
|------|--------|
| Route | `GET /api/v1/admin/prospects/export/research` |
| AuthZ | `MASTER_PROSPECTS_EXPORT_RESEARCH` (`master.prospects.export.research`) · read route (no mutation MFA) |
| Data | Active prospects → admitted snapshot `row_payload` or legacy canonical projection |
| Identity | Server-owned `export_record_ref` on every row (mints `prs-exp-export:{uuid}` when missing) |
| Safety | RFC 4180 serialize + tab-prefix formula escape; E.164 `+…` phones preserved |
| Folded reconciliation (#2929 post-merge) | Local ledger `PRS-P4-U005-MERGED` + `PRS-P4-U006` IN_PROGRESS; U005 evidence merge attestation; MOI fragments + MCE reconcile admission |

## Out of scope

Import batch history (P4-007), frontend export UI, compliance export, deploy.

## Validation (local)

```bash
cd backend && npx jest \
  src/modules/prospects/prospects-research-csv-serialize.util.spec.ts \
  src/modules/prospects/prospects-research-csv-export.service.spec.ts \
  src/modules/prospects/prospects-export-research.http-security.spec.ts \
  src/modules/prospects/prospects-mfa-catalog.metadata.spec.ts \
  --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

Reconcile admission: [`b77aeb51-8adc-4632-8862-5f312556d549.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/b77aeb51-8adc-4632-8862-5f312556d549.json) (`ledger_base_sha` = `ca7fffd950eb6516726e421ee6392bc4bb92e18d`; P5 rebase onto `origin/main`; `target_pull_request` = 2930).

## T2 companion (Grok HOLD remediation)

`IR-P4006-T2-001` + `IR-P4006-DI-001`: coordinator-admitted companion for Prisma/IAM export permission wiring and shared-auth Prospects export DI stubs — [P4_U006_T2_COMPANION_ADMISSION.md](P4_U006_T2_COMPANION_ADMISSION.md).

## Independent review

**MERGED attestation** — distinct Grok 4.7 PASS (Library [`docs/prs-u04006-final-independent-review-grok47-rr3.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u04006-final-independent-review-grok47-rr3.md), `bc-4bc749c9`; rr1 HOLD / rr2 wrong HEAD historical). §30.7: https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2930#issuecomment-8103082098

## i18n

No user-facing product copy (Master Admin backend only). No translation keys added.