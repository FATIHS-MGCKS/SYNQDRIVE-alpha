# PRS-U-P3-003 — independent architecture review

| Field | Value |
|-------|-------|
| Reviewer | independent-grok-4.7 (`bc-53151210-8b33-5150-86fc-2de08101c91b`) |
| Branch | `cursor/prs-p3-u003-dtos-validation-pipes-7c93` |
| Reviewed HEAD | `6e8266d06d52ea1b372ef1dc9c95d14c89cce6f8` (uncommitted `backend/src/modules/prospects/dto/*`) |
| Diff | uncommitted new files under `backend/src/modules/prospects/dto/*` only |
| Authoring | Reviewer did **not** author the DTO implementation |
| Date | **2026-12-22** |

## Verdict

**PASS** (re-reviewed after `cursor` + batch-cap fixes in `ListProspectsQueryDto` / `ImportProspectsValidationPipe`)

## Scope check

| Check | Result |
|-------|--------|
| Write scope = `backend/src/modules/prospects/dto/*` | **PASS** |
| No controller / service / module / Prisma wiring | **PASS** |
| Platform-global (no `organizationId` on DTOs) | **PASS** |
| CRM vs research write guards | **PASS** |
| List contract vs [`API_CONTRACT.md`](../API_CONTRACT.md) | **PASS** (`cursor` + `limit`; transitional `page`) |
| Detail aggregate contract | **PASS** (residuals) |
| Write create/update contracts | **PASS** (residuals) |

Uncommitted tree contains only the twelve new `dto/*` files. `prospects.controller.ts`, `prospects.service.ts`, and `prospects.module.ts` are unchanged. Controller wiring belongs to **PRS-U-P3-004**.

## Findings

1. **Scope — PASS.** Unit register write scope is `backend/src/modules/prospects/dto/*`. Git status shows only that untracked directory. Import row DTOs and pipes live inside that path; they do not implement the P4 CSV pipeline.

2. **Platform-global (PRS-OD-008) — PASS.** Create/update/import/list/detail DTOs have no `organizationId`. Independent probe: `CreateProspectDto` rejects `organizationId` under `forbidNonWhitelisted`. `convertedOrgId` remains a read-only detail field.

3. **CRM guards — PASS.** [`CANONICAL_DATA_MODEL.md`](../CANONICAL_DATA_MODEL.md) research vs CRM matrix and [`IMPORT_SYNCHRONIZATION_CONTRACT.md`](../IMPORT_SYNCHRONIZATION_CONTRACT.md) `CRM_FIELD_PROTECTED` are encoded as:
   - `ImportProspectRowDto` omits lifecycle, priority, assignment, conversion, internal acquisition notes, lock/admission/audit keys.
   - `ProspectImportCrmGuardPipe` rejects camelCase and snake_case CRM keys with code `CRM_FIELD_PROTECTED`.
   - `UpdateProspectDto` omits conversion, admission pointer, durable export ref, and audit stamps; `ProspectUpdateCrmGuardPipe` rejects those keys.
   - CRM create/update **may** set `status`, `priority`, `assignedToUserId`, `internalAcquisitionNotes` (CRM-owned).
   - CRM write DTOs reject research-legal `synqdrivePotentialBand` and computed `leadScore`.
   - `PROSPECTS_VALIDATION_PIPE_OPTIONS` uses `whitelist` + `forbidNonWhitelisted` + `transform`.

4. **List contract — FAIL.** [`API_CONTRACT.md`](../API_CONTRACT.md) requires cursor-based list pagination: `?cursor=&limit=`, max limit 100. `ListProspectsQueryDto` implements **page/limit** (matching current `parsePagination`) and **rejects `cursor`** as a non-whitelisted property. Independent probe: `{ cursor: "abc", limit: 20 }` fails whitelist validation; `limit: 100` passes; `limit: 101` fails `@Max(100)`.

   This is blocking for the unit, not a P3-004 residual: **PRS-U-P3-004** write scope is `prospects.controller.ts` + `prospects.service.ts`. The list query contract must be complete in `dto/*` here. Page/limit also diverges from the named API contract that P3 is required to found APIs on ([`MASTER_IMPLEMENTATION_PLAN.md`](../MASTER_IMPLEMENTATION_PLAN.md)).

5. **Detail contract — PASS with residuals.** `ProspectDetailDto` is a read aggregate: CRM root + `lockVersion` + durable identity + conversion linkage + optional `companyIdentity`, `locations`, `contacts`, `digitalPresence`, `fleetProfile`, and admitted-snapshot summary. Nested identity/location/contact/snapshot rows are mapped. `digitalPresence` and `fleetProfile` are passed through as Prisma entity types (includes `prospectId` and timestamps). Activities, tasks, lead score, and contact eligibility are correctly absent (later units / models not in M1).

6. **Write contracts — PASS with residuals.** `CreateProspectDto` requires `companyName` + `businessType` and accepts CRM operational fields. `UpdateProspectDto` is partial and allows optional `lockVersion` (PRS-OD-003). Delete needs no body DTO. Residuals below do not independently fail CRM-guard checks.

## Blocking defect

| ID | Contract | Evidence | Required correction |
|----|----------|----------|---------------------|
| P3-U003-F1 | List pagination | `ListProspectsQueryDto` exposes `page`/`limit` and rejects `cursor` | Align list query DTO with [`API_CONTRACT.md`](../API_CONTRACT.md): accept `cursor` + `limit` (max 100). If page/limit must remain for the live service during P3-004, that dual contract still has to be declared in this unit’s DTOs rather than forbidding `cursor`. |

## Non-blocking residuals (do not independently fail CRM/scope)

- `CreateProspectDto` accepts client-supplied `exportRecordRef` / external research namespace+id. Durable identity treats `export_record_ref` as platform-owned; P3-004/P4 should not persist spoofable client refs without server issuance.
- `ImportProspectsValidationPipe` validates row shape but does not enforce `importBatchMaxRows` (500) or reject an empty array. Probe: 501 valid rows accepted; `[]` accepted. `ImportProspectsBodyDto` declares those array limits but the array-body pipe does not use it.
- Import validation pipe does not compose `ProspectImportCrmGuardPipe`; CRM keys still fail `forbidNonWhitelisted`. P3-004 should compose both.
- `PROSPECTS_VALIDATION_PIPE_OPTIONS.transformOptions.enableImplicitConversion` is `false`; global `main.ts` pipe currently uses `true`. P3-004 wiring should use the prospect options (query DTO already `@Type(() => Number)`).
- PATCH still accepts `status` including `CONVERTED`; lifecycle FSM is **PRS-U-P6-007**.
- Unit spec covers 8 cases; it does not assert cursor, limit 100, `organizationId`, or import batch caps.

## Validation executed

```bash
cd backend && npx jest src/modules/prospects/dto/prospect.dto.validation.spec.ts --runInBand --no-coverage
# 8/8 PASS
```

Independent `plainToInstance` + `validate` / pipe probes on create, update, import, list query, CRM guards, and list/detail mappers (2026-12-22). `npx tsc --noEmit` reported no errors under `src/modules/prospects/dto`.

## Required re-review

Re-review after `ListProspectsQueryDto` implements the API_CONTRACT list pagination (`cursor` + `limit`, max 100) without expanding write scope beyond `dto/*`.
