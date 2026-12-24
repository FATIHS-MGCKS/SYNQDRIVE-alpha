# PRS-U-P3-010 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P3-010 |
| Branch | `cursor/prs-p3-u010-disposable-pg-crud-539b` |
| Base | `main` @ `7068e8c74d7e42ea41b00df54d008c629cc1863e` (#2913 merge) |
| Owner OD | PRS-OD-019 (full evidence certification) |
| Status | **IN_PROGRESS** (awaiting independent Grok 4.7 review) |

## Scope delivered

Disposable PostgreSQL integration proofs for P3-004–009 service paths (no new product API surface):

| Spec | Coverage |
|------|----------|
| `prospects-admin-crud.postgres.integration.spec.ts` | `createFromDto`, `listAdmin`, `updateFromDto` + optimistic `lockVersion`, `findDetailById` |
| `prospects-subresources.postgres.integration.spec.ts` | Contact/location CRUD, primary demotion, normalization; archived prospect guard |
| `prospects-research-snapshots.postgres.integration.spec.ts` | Append sequence, admit/supersede, reject, list/detail |
| `prospects-delete-admin.postgres.integration.spec.ts` | F2 soft-archive child retention (hardened loopback guard) |

Shared guardrail helper: `testing/prospects-disposable-pg.helper.ts` — opt-in `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1` (legacy `PROSPECTS_DELETE_ARCHIVE_POSTGRES_INTEGRATION=1` still honored), loopback-only `prs_p3_*` database name, production host deny-list.

## Validation (local)

```bash
# disposable DB must exist and migrations applied (see USR-P3A gate patterns)
export PRS_P3_ADMIN_POSTGRES_INTEGRATION=1
export DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public

cd backend && npx jest \
  src/modules/prospects/prospects-admin-crud.postgres.integration.spec.ts \
  src/modules/prospects/prospects-subresources.postgres.integration.spec.ts \
  src/modules/prospects/prospects-research-snapshots.postgres.integration.spec.ts \
  src/modules/prospects/prospects-delete-admin.postgres.integration.spec.ts \
  --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
```

Without opt-in env, all suites `describe.skip` (safe for default `npm test`).

## Folded reconciliation (#2913 post-merge)

Same PR includes U009 ledger freeze + `PRS-P3-U009-MERGED` row, U009 evidence merge attestation pointer, MOI `PRS-P3-U009-MERGED` milestone event.

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (not self-attested).

## i18n

No user-facing product copy (backend-only unit).