# PRS-U-P4-002 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P4-002 |
| Branch | `cursor/prs-u-p4-002-csv-parser-validator-5cf7` |
| Base | `main` @ `a7c3c48fd4fd092b01a6c000ba51cd8354aadf27` (#2919 merge) |
| Owner OD | PRS-OD-002 (CSV research contract) |
| Status | **IN_PROGRESS** (awaiting independent Grok 4.7 review) |
| Scope tier | T0 — backend prospects CSV parse + validate service |

## Scope delivered

| Item | Detail |
|------|--------|
| Service | `ProspectsResearchCsvParseService` — UTF-8/BOM strip, delimiter detect (`,` / `;`), RFC 4180 parse, header alignment to 46-col contract, normalization stage, JSON Schema row validation (`research-schema.v1.json`) |
| Errors | Structured row/header issues (`PRS_CSV_*` codes) for preview consumers (P4-003) |
| Module export | `ProspectsResearchCsvParseService` exported from `ProspectsModule` (no preview HTTP in this unit) |
| Fixtures | Tests read `architecture/prospects/fixtures/examples/*.v1.csv` |

## Folded reconciliation (#2919 post-merge)

Same PR includes local + platform ledger freeze/`PRS-P4-U001-MERGED`, U001 evidence merge attestation pointer, MOI `PRS-P4-U001-MERGED` + `PRS-P4-U002` IN_PROGRESS fragments; MCE reconcile admission for platform tail on #2924; `ledger_base_sha` = PR base `origin/main` @ `a7c3c48fd4fd092b01a6c000ba51cd8354aadf27`.

## Out of scope

Import preview/confirm HTTP (P4-003+), entity resolution, frontend, Prisma schema, deploy.

## Validation (local)

```bash
bash architecture/prospects/scripts/validate-research-csv-contract.sh
cd backend && npm ci && npx jest src/modules/prospects/prospects-research-csv-parse.service.spec.ts \
  src/modules/prospects/prospects-research-csv-template.service.spec.ts --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
node --test architecture/scripts/moi/moi-ledger-pr-policy.test.mjs
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
```

Reconcile admission: [`587fb4c7-1190-47b9-b8ff-07fe6ed6998f.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/587fb4c7-1190-47b9-b8ff-07fe6ed6998f.json) (`ledger_base_sha` = PR base `a7c3c48fd4fd092b01a6c000ba51cd8354aadf27`).

## Dependencies (T2 avoided)

JSON Schema validation uses `ajv` / `ajv-formats` via existing transitive `node_modules` resolution (`ajv/dist/2020`); **no** `backend/package.json` / `package-lock.json` change (production DB guard bundle hash unchanged).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (not self-attested).

## i18n

No user-facing product copy (Master Admin backend only). No translation keys added.