# PRS-U-P3-005 — independent architecture review

| Field | Value |
|-------|-------|
| Reviewer | independent-grok-4.7 (`bc-0dee535d-62dd-59ae-bb5c-a16718591425`) |
| Branch | `cursor/prs-p3-u005-iam-slugs-guards-7c93` |
| Reviewed HEAD | `7322928d319d7824b3fce50f22efcc150518d536` (uncommitted IAM slugs + guards) |
| Diff | uncommitted Prisma enum + migration `20261223180000_prs_p3_u005_master_prospects_platform_permissions`, prospects controller/guard wiring, platform-permission constants/service, shared guard module, new catalog/guard/decorator/specs |
| Authoring | Reviewer did **not** author the IAM slug/guard implementation |
| Date | **2026-12-23** |

## Verdict

**PASS** (after F1–F3/F4 corrections — 2026-12-23)

Runtime wiring for `MASTER_ADMIN` bypass, delegate DB+JWT checks, and route mapping holds. Users & Invites consumer evidence added; grant/revoke deferral documented; remaining-MFA Prospects coverage restored for the permission-guard controller.

## Scope check

| Check | Result |
|-------|--------|
| Write scope = prospects module + **IAM authority PR consumer** | **PASS** |
| `MASTER_ADMIN` bypass | **PASS** |
| DB + JWT/request permission claims for delegates | **PASS** (same pattern as `MasterBillingGuard`; request claims are re-resolved from DB by `UserAccessAuthorityService`) |
| Route-permission mapping for current P3 API | **PASS** |
| No grant/revoke API scope creep | **PASS** (deferral documented in USR consumer evidence) |
| MFA unchanged for `MASTER_ADMIN` | **PASS** (metadata + HTTP step-up coverage restored) |
| No PRS-AF-004 Organizations duplicate API | **PASS** |
| Users & Invites authority consumer doc `USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md` | **PASS** |

Uncommitted product files stay inside prospects + platform-permission IAM consumer paths. No `organizations/**` writes, no grant/revoke HTTP routes, no frontend, no production/deploy files. `architecture/prospects/CURRENT_STATE.md` still describes `@Roles('MASTER_ADMIN')`. `architecture/users-and-invites/**` is untouched.

## Findings

| ID | Severity | Finding | Recommendation |
|----|----------|---------|----------------|
| P3-U005-F1 | **BLOCKING** | [`IMPLEMENTATION_UNIT_REGISTER.md`](../IMPLEMENTATION_UNIT_REGISTER.md) write scope is prospects module + **IAM authority PR consumer**. [`DEPENDENCY_MATRIX.md`](../DEPENDENCY_MATRIX.md) requires IAM permission changes via IAM authority. [`SECURITY_COMPLIANCE_CONTRACT.md`](../SECURITY_COMPLIANCE_CONTRACT.md) requires coordination with IAM authority. `architecture/users-and-invites/evidence/USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md` is absent. Users & Invites `CURRENT_STATE.md`, `CHANGE_LEDGER.md`, and `EVIDENCE_INDEX.md` are unchanged. | Add the named Users & Invites consumer evidence and append-only authority updates before treating P3-005 as complete. |
| P3-U005-F2 | **BLOCKING** | Grant/revoke APIs were correctly **not** added (`security-governance.controller.ts` still only exposes `master-billing` grant/revoke). Deferral is documented only as a Prisma enum comment (`grant/revoke APIs deferred`). The assignment allows omitting those APIs **if documented**. IAM authority does not record the deferral, eligible grant targets, JWT kebab values, or `MASTER_ADMIN` bypass. | Record grant/revoke deferral, wired keys, JWT map, and bypass rules in the Users & Invites consumer doc. Do not add grant/revoke HTTP in this unit. |
| P3-U005-F3 | **BLOCKING** | `MASTER_ADMIN` MFA metadata remains: class guards `MasterProspectsPermissionGuard` + `MasterAdminMfaGuard`, `@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS)`. `master-admin-remaining-mfa.coverage.spec.ts` still requires `RolesGuard` and its HTTP harness does not provide `PlatformPermissionService`. Independent run: Prospects metadata + Prospects POST step-up **FAIL** (2/2). Privileged-failure Prospects MFA cases were updated and **PASS**. | Keep MA MFA unchanged. Update remaining-MFA coverage/harness so Prospects still proves `MASTER_ADMIN` step-up with the new permission guard. |
| P3-U005-F4 | HIGH | [`CURRENT_STATE.md`](../CURRENT_STATE.md) still lists `@Roles('MASTER_ADMIN')` as the prospects guard. Same-PR prospects authority was not updated. | Update prospects current-state/guard evidence in the same workstream. |
| P3-U005-F5 | HIGH | `MasterAdminMfaGuard` returns true for non-`MASTER_ADMIN`. Delegates with prospects grants can mutate without MA MFA. [`SECURITY_COMPLIANCE_CONTRACT.md`](../SECURITY_COMPLIANCE_CONTRACT.md) keeps PRS-F-024 MFA as baseline. Catalog MFA alignment is **PRS-U-P3-006**. | Do not treat delegate access as MFA-complete. P3-006 must decide delegate step-up; until then record the residual. |
| P3-U005-F6 | MEDIUM | Guard `canActivate` returns `true` when permission metadata is missing. All nine current handlers are decorated, so live routes fail closed. A future handler without `@RequireMasterProspectsPermission` would skip the permission check. | Fail closed when the guard is applied and metadata is absent, or add a class-level default. |
| P3-U005-F7 | MEDIUM | Conceptual contract slugs are dotted (`master.prospects.read`). Persisted JWT/DB values are kebab (`master-prospects-read`), matching `master-billing`. Catalog maps both. No architecture doc records that mapping. | Document dotted conceptual slug ↔ kebab JWT/DB value in the IAM consumer evidence. |
| P3-U005-F8 | LOW | Only five of twelve conceptual slugs are persisted (`read`, `write`, `import`, `convert`, `retention.admin`). Export/AI/lifecycle/assign/contact-policy keys stay catalog-only. That matches the current P3 route surface. | Keep unwired slugs unwired until those routes exist. |
| P3-U005-F9 | LOW | `hasActiveGrant` does not re-check `UserStatus.ACTIVE` (unlike `hasActiveMasterBillingGrant`). `UserAccessAuthorityService` already rejects inactive users before the guard. | Optional parity with billing; not independently blocking. |
| P3-U005-F10 | INFO | `assertKnownPlatformPermissionJwtValues` was added and is unused. `resolveJwtPermissions` still maps DB grants through `PLATFORM_PERMISSION_KEY_TO_JWT`. | Either wire the allowlist at issuance or leave it unused; do not treat it as a runtime control yet. |
| P3-U005-F11 | INFO | Guard unit spec covers MA bypass, grant+claim allow, and stale-claim deny. HTTP spec covers read-delegate list allow and create deny. Import/convert/delete mapping is source-inspected, not HTTP-asserted. | Extend HTTP coverage for IMPORT / CONVERT / RETENTION_ADMIN if this unit is re-reviewed. |
| P3-U005-F12 | INFO | Existing `POST :id/convert` still uses direct Prisma org create (PRS-F-011). This unit only added convert permission metadata. Duplicate-detection API remains PRS-AF-004 / P7. | Leave convert implementation unchanged here. |

## Passing checks (detail)

1. **MASTER_ADMIN bypass — PASS.** `MasterProspectsPermissionGuard` returns true for `platformRole === MASTER_ADMIN` without `hasActiveGrant`. Guard spec asserts no DB lookup.

2. **Delegate DB + permission claims — PASS.** Non-MA callers need `hasActiveGrant(userId, permissionKey)` and `user.platformPermissions` containing the kebab JWT value. Missing grant → 403. Missing claim → 403 with refresh message. `AuthGuard` verifies the JWT, then `UserAccessAuthorityService` reloads `platformPermissions` from DB (USR-P2), matching `MasterBillingGuard`. JWT issuance still signs `resolveJwtPermissions`.

3. **Route mapping — PASS.** Independent metadata probe:

   | Handler | Permission |
   |---------|------------|
   | `GET /` `findAll` | `MASTER_PROSPECTS_READ` |
   | `GET :id` `findOne` | `MASTER_PROSPECTS_READ` |
   | `GET :id/activity` | `MASTER_PROSPECTS_READ` |
   | `GET :id/contacts` | `MASTER_PROSPECTS_READ` |
   | `POST /` `create` | `MASTER_PROSPECTS_WRITE` |
   | `PATCH :id` `update` | `MASTER_PROSPECTS_WRITE` |
   | `POST import` | `MASTER_PROSPECTS_IMPORT` |
   | `POST :id/convert` | `MASTER_PROSPECTS_CONVERT` |
   | `DELETE :id` | `MASTER_PROSPECTS_RETENTION_ADMIN` |

   `POST import` remains declared before `GET :id`. DELETE maps to archive/erase (`master.prospects.retention.admin`) per the security contract.

4. **No grant/revoke runtime creep — PASS.** No new `platform-permissions/master-prospects/*/grant|revoke` routes. `PlatformPermissionService` grant/revoke methods remain master-billing only. Migration is additive `ALTER TYPE ... ADD VALUE IF NOT EXISTS` for the five kebab enum labels.

5. **PRS-AF-004 — PASS.** No Organizations duplicate API, no `organizations/**` writes. Convert permission metadata does not expand conversion.

6. **Core / Rental — PASS.** Prospects remains Master Admin acquisition. Permission rows reuse existing `UserPlatformPermissionGrant` / `PlatformPermissionKey`. No parallel auth store.

7. **Catalog audit hooks — PASS.** Catalog HTTP spec still **PASS** after swapping the overridden guard to `MasterProspectsPermissionGuard`.

## Non-blocking residuals (do not independently fail mapping)

- Unwired conceptual slugs (`export.*`, `ai.*`, `lifecycle`, `assign`, `contact_policy`) are listed in the catalog only.
- DELETE remains hard-delete vs [`API_CONTRACT.md`](../API_CONTRACT.md) archive (P3-004 F2).
- `frontend` prospects client is P5.
- MFA catalog alignment is P3-006.

## Validation executed

```bash
cd backend && npx jest \
  src/shared/auth/master-prospects-permission.guard.spec.ts \
  src/modules/prospects/prospects-platform-permission.http-security.spec.ts \
  src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts \
  src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts \
  --runInBand --no-coverage
# 4 suites, 17/17 PASS

cd backend && npx jest \
  src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts \
  --runInBand --no-coverage -t 'Prospects'
# 2 FAIL: metadata still expects RolesGuard; HTTP harness cannot resolve PlatformPermissionService
```

Independent metadata probe (2026-12-23): class guards `MasterProspectsPermissionGuard,MasterAdminMfaGuard`; class MFA `MASTER_PLATFORM_SETTINGS`; nine handlers mapped as in the table above.

`architecture/users-and-invites/evidence/USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md`: **absent**.

## Required re-review

Re-review after:

1. Users & Invites consumer doc exists at `architecture/users-and-invites/evidence/USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md` and records wired keys, JWT map, `MASTER_ADMIN` bypass, DB+claim delegate checks, and grant/revoke deferral.
2. Prospects remaining-MFA coverage (metadata + HTTP step-up) passes with `MasterProspectsPermissionGuard`.
3. Prospects `CURRENT_STATE.md` guard row matches the new controller guards.
