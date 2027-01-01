# PRS-U-P7-001 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P7-001 |
| Branch | `cursor/prs-u-p7-001-conversion-saga-6a74` |
| Base (Supervisor t57u) | `main` @ `7c841aced01b2cbaaa122f6906e0bfd38e49d4f6` |
| Owner OD | PRS-OD-007 |
| Status | **OPEN** — convert HTTP **fail-closed** (`501` / `raceSafetyGate: PENDING_SUPERVISOR_VERIFICATION`) until Supervisor verifies parallel PG concurrency spec |

## Scope summary

- **Saga steps 1–4:** initiate (`ProspectConversionAttempt` + `conversionIdempotencyKey`) → PRS-AF-004 duplicate-check via `ProspectConversionOrganizationsAdapter` → outcome routing → field-mapping hooks.
- **Outcome routing:** `MATCH_UNIQUE` → link-existing only; `MATCH_AMBIGUOUS` / `prefetchTruncated` → `BLOCKED_MANUAL` + `ENTITY_AMBIGUOUS`; `NO_MATCH` → `createWithAdmin` via port only (no `prisma.organization.create` in prospects).
- **Race safety:** `pg_advisory_xact_lock64` on `prospectConversionOrgCreateLockKey(lockSeed)` + in-flight `CREATE_IN_PROGRESS` attempt guard before org create.
- **Migration:** additive `prospect_conversion_attempts` only (no org unique constraint — Owner ack not requested).

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20270101120000_prs_p7_u001_conversion_attempt/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `backend/src/modules/prospects/conversion/prospect-conversion-field-mapping.ts` |
| **T0** | 4 | `backend/src/modules/prospects/conversion/prospect-conversion-organizations.adapter.ts` |
| **T0** | 5 | `backend/src/modules/prospects/conversion/prospect-conversion-organizations.port.ts` |
| **T0** | 6 | `backend/src/modules/prospects/conversion/prospect-conversion-routing.spec.ts` |
| **T0** | 7 | `backend/src/modules/prospects/conversion/prospect-conversion-routing.ts` |
| **T0** | 8 | `backend/src/modules/prospects/conversion/prospect-conversion-saga.service.spec.ts` |
| **T0** | 9 | `backend/src/modules/prospects/conversion/prospect-conversion-saga.service.ts` |
| **T0** | 10 | `backend/src/modules/prospects/conversion/prospect-conversion.postgres.integration.spec.ts` |
| **T0** | 11 | `backend/src/modules/prospects/conversion/prospect-conversion.types.ts` |
| **T0** | 12 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 13 | `backend/src/modules/prospects/prospects.service.ts` |
| **T0** | 14 | `backend/src/shared/database/pg-advisory-lock.util.ts` |
| **T1** | 15 | `architecture/prospects/API_CONTRACT.md` |
| **T1** | 16 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 17 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 18 | `architecture/prospects/CUSTOMER_CONVERSION_CONTRACT.md` |
| **T1** | 19 | `architecture/prospects/DEPENDENCY_MATRIX.md` |
| **T1** | 20 | `architecture/prospects/FINDINGS_REGISTER.md` |
| **T1** | 21 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 22 | `architecture/prospects/REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| **T1** | 23 | `architecture/prospects/evidence/P7_U001_IMPLEMENTATION_EVIDENCE.md` |
| **T2 (t56u)** | 24 | `backend/src/modules/prospects/prospects-convert-deferred.spec.ts` |

**T0** = 14 · **T1** = 9 · **T2** = 1 · **Total** = 24

## Tests

| Command | Intent |
|---------|--------|
| `npm test -- --runInBand prospect-conversion-routing prospect-conversion-saga.service prospects-convert-deferred` | Outcome routing + saga port wiring + convert still `501` |
| `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 DATABASE_URL=…prs_p3_*… npm test -- --runInBand prospect-conversion.postgres.integration` | Parallel conversion create guard (1 create, 1 blocked `CONVERSION_IN_FLIGHT`) |

## Hard bans attestation

| Ban | Status |
|-----|--------|
| No `backend/src/modules/organizations/**` writes | **PASS** |
| No `prisma.organization.create` in prospects module runtime | **PASS** |
| Convert HTTP production enable | **DENIED** — `501` retained |

## Owner follow-up (report only)

- Optional future **org identity unique constraint** on normalized VAT for belt-and-suspenders dedupe — not added in this PR (no Owner ack).