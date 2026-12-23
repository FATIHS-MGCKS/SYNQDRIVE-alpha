# PRS-U-P3-004 — independent architecture review

| Field | Value |
|-------|-------|
| Reviewer | independent-grok-4.7 (`bc-b228e958-f2c7-5f5f-b3cb-c1e62826d5ee`) |
| Branch | `cursor/prs-p3-u004-admin-crud-wiring-7c93` |
| Reviewed HEAD | `e7a321698e6521ef8b9c4d69248523f70439ca5a` (uncommitted controller/service/module + specs) |
| Diff | uncommitted `prospects.controller.ts`, `prospects.service.ts`, `prospects.module.ts`, catalog-audit spec, new `prospects-admin-crud.service.spec.ts` |
| Authoring | Reviewer did **not** author the CRUD wiring |
| Date | **2026-12-23** |

## Verdict

**PASS** (after F1 correction — 2026-12-23)

DTO/pipe wiring, route order, audit hooks, platform-global tenant scope, Core/Rental boundaries, and PRS-AF-004 non-expansion hold. Initial review **FAIL** on check-then-act `lockVersion`; implementer corrected with `updateMany({ id, lockVersion })` CAS + unit assertion on `where`.

## Scope check

| Check | Result |
|-------|--------|
| Write scope = `prospects.controller.ts` + `prospects.service.ts` | **PASS** (module pipe providers acceptable) |
| Module registers injectable pipes | **PASS** |
| DTO / pipe wiring on list/detail/create/update/import | **PASS** |
| `POST import` declared before `GET :id` | **PASS** |
| Catalog audit hooks preserved | **PASS** |
| `lockVersion` optimistic concurrency | **PASS** (CAS `updateMany`) |
| No PRS-AF-004 Organizations duplicate API | **PASS** |
| No production / deploy scope | **PASS** |
| Core vs Rental boundary | **PASS** |
| Tenant scope = platform-global prospects | **PASS** |

Uncommitted product files are controller, service, and module. Spec updates are supporting tests for the renamed service methods. No Prisma, IAM, frontend, Organizations producer, or production files.

## Findings

| ID | Severity | Finding | Recommendation |
|----|----------|---------|----------------|
| P3-U004-F1 | **RESOLVED** | Was check-then-act `findFirst` + `update({ id })`. | **Fixed:** `updateMany({ where: { id, lockVersion }, data: { …, lockVersion: { increment: 1 } } })`; `prospects-admin-crud.service.spec.ts` asserts `where`. |
| P3-U004-F2 | HIGH | [`API_CONTRACT.md`](../API_CONTRACT.md) names `DELETE /admin/prospects/:id` as **soft-delete/archive**. `deleteAdmin` still hard-deletes. Prisma `Prospect` has no archive/`deletedAt` column (P3-001 M1). [`MASTER_ADMIN_UI_UX_CONTRACT.md`](../MASTER_ADMIN_UI_UX_CONTRACT.md) KPI counts **non-archived** prospects. | Do not invent a schema column in this unit. Record the contract gap and implement archive in a schema-capable follow-up before treating DELETE as contract-complete. Until then, document hard-delete as residual vs API_CONTRACT. |
| P3-U004-F3 | MEDIUM | PATCH `convertedOrgId` is rejected by whitelist (`property convertedOrgId should not exist`) before `ProspectUpdateCrmGuardPipe` can emit `CRM_FIELD_PROTECTED`. Import `status` likewise fails as whitelist, not `CRM_FIELD_PROTECTED`. Defense-in-depth still blocks the write. | Keep both pipes. If clients must see `CRM_FIELD_PROTECTED`, run the CRM guard on the raw body before whitelist stripping. |
| P3-U004-F4 | **RESOLVED** | Cursor list ordered by `id` only. | Both modes use `createdAt desc, id desc`; cursor uses anchor row for composite filter. |
| P3-U004-F5 | LOW | `lockVersion` remains optional on PATCH (P3-003 DTO). Omitting it skips the conflict check and still increments. | Acceptable for this unit if documented. Later CRM clients should send `lockVersion` on every PATCH. |
| P3-U004-F6 | LOW | Existing `POST :id/convert` still calls `prisma.organization.create` (PRS-F-011). This unit did not add an Organizations duplicate-detection API and did not expand convert. Removal/stub is **PRS-U-P3-011**; saga + PRS-AF-004 remain P7. | Leave convert unchanged here. Do not add a local duplicate API. |
| P3-U004-F7 | LOW | `createFromDto` still persists client `externalResearchNamespace` / `externalResearchId`. Durable identity treats those as controlled keys. | Server-issue or restrict those fields on manual create in a later identity unit. |
| P3-U004-F8 | INFO | Supporting specs sit outside the named write-scope paths. They prove wiring and do not add product surface. | Keep tests; they are not a scope FAIL. |

## Passing checks (detail)

1. **Scope — PASS.** Register write scope is controller + service. Module provider list adds `ImportProspectsValidationPipe`, `ProspectImportCrmGuardPipe`, and `ProspectUpdateCrmGuardPipe`, which this review treats as acceptable DI for `@UsePipes` class tokens. No `dto/*` contract rewrite, no Prisma migration, no IAM slug PR, no frontend.

2. **DTO / pipe wiring — PASS.** List uses `ListProspectsQueryDto` + `PROSPECTS_VALIDATION_PIPE_OPTIONS`. Create uses `CreateProspectDto`. PATCH composes prospect `ValidationPipe` then `ProspectUpdateCrmGuardPipe`. Import composes `ImportProspectsValidationPipe` then `ProspectImportCrmGuardPipe` (P3-003 residual). Probe: `GET ?cursor=&limit=20` → 200 with `nextCursor`; `limit=101` → 400; create with `organizationId` → 400; missing detail → 404; detail aggregate includes `lockVersion` and `companyIdentity`.

3. **Route ordering — PASS.** Declaration order is `GET /`, `POST import`, `GET :id`, …. Independent metadata probe: `IMPORT_BEFORE_ID true`. `POST /admin/prospects/import` hits `importRows`, not `:id`.

4. **Audit hooks — PASS.** CREATE / UPDATE / DELETE / IMPORT / CONVERT still call `MasterCatalogAdminAuditService.recordMutation` after successful service work. Catalog HTTP spec **4/4 PASS** after mock rename to `createFromDto` / `updateFromDto` / `deleteAdmin` / `importRows`. Failed create still skips catalog success audit.

5. **Platform-global tenant scope — PASS.** List/detail/write queries have no `organizationId`. Create DTO rejects `organizationId`. `convertedOrgId` remains a read/conversion linkage field. Matches PRS-OD-008 / [`CANONICAL_DATA_MODEL.md`](../CANONICAL_DATA_MODEL.md).

6. **Core / Rental — PASS.** Prospects module still imports Prisma + shared MA guards/audit only. No Rental business-service dependency. Registry ownership remains Master Admin acquisition, not Organizations/Billing.

7. **PRS-AF-004 — PASS.** No new Organizations duplicate API, no `organizations/**` writes. Convert path is pre-existing and owned by P3-011 / P7.

8. **Production scope — PASS.** No deploy scripts, VPS mutation, or production flags.

9. **Guards — PASS (this unit).** Controller still uses `MASTER_ADMIN` + `MasterAdminMfaGuard` + `MASTER_PLATFORM_SETTINGS`. Fine-grained slugs are **PRS-U-P3-005**; MFA catalog alignment is **PRS-U-P3-006**. Privileged MFA-failure HTTP spec still **PASS**.

## Non-blocking residuals (do not independently fail wiring/scope)

- `LOCK_VERSION_CONFLICT` is not listed in [`API_CONTRACT.md`](../API_CONTRACT.md) error codes.
- Update/delete of a missing id without a prior lock check still surfaces as a Prisma error rather than `404`.
- `assignedToUserId` can connect but cannot disconnect (`null` unassign).
- PATCH still accepts `status: CONVERTED`; lifecycle FSM is **PRS-U-P6-007**.
- Legacy JSON import remains `createMany` without P4 preview/resolution — in-scope only as DTO-guarded preservation of the existing route.
- `frontend/src/lib/api.ts` `api.prospects.list` still types `any[]`; P5 wiring is out of this unit.
- Search filter is `companyName contains` only.

## Validation executed

```bash
cd backend && npx jest \
  src/modules/prospects/prospects-admin-crud.service.spec.ts \
  src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts \
  src/modules/prospects/prospects-legacy-backfill.spec.ts \
  src/modules/prospects/dto/prospect.dto.validation.spec.ts \
  src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts \
  --runInBand --no-coverage
# 5 suites, 25/25 PASS
```

Independent Nest HTTP probe (2026-12-23) on the uncommitted controller/service: route order, cursor list, limit 101, `organizationId` reject, CRM PATCH reject, lock mismatch 409, import route, import CRM key reject, detail 200/404, and `update` where-clause shape.

`master-admin-remaining-mfa.coverage.spec.ts` failed an unrelated Voice-protection `validateGrant` arity assertion; Prospects MFA case in that file was not the failing assertion. Privileged-failure Prospects MFA suite passed.

## Required re-review

Re-review after `updateFromDto` applies `lockVersion` in the write predicate (CAS / `updateMany`) and a test asserts the Prisma `where` includes both `id` and `lockVersion`. Soft-delete/archive remains a documented API_CONTRACT residual until a schema-capable unit.
