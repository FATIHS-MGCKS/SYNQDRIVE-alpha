# USR — PRS-U-P3-005 consumer record (Master prospects platform permissions)

**Consumer workstream:** PRS (Prospects / Acquisition Center)  
**IAM owner:** Users & Invites (`UserPlatformPermissionGrant` / `PlatformPermissionKey`)  
**Date:** 2026-12-23

## Summary

PRS-U-P3-005 provisions **five** delegated Master Admin platform permission keys for the current P3 HTTP surface. Full conceptual slug catalog lives in [`master-prospects-platform-permission.catalog.ts`](../../../backend/src/modules/users/platform-permissions/master-prospects-platform-permission.catalog.ts).

## Conceptual slug ↔ persisted JWT/DB

| Conceptual slug (`master.prospects.*`) | `PlatformPermissionKey` | JWT / DB value |
|--------------------------------------|-------------------------|----------------|
| `master.prospects.read` | `MASTER_PROSPECTS_READ` | `master-prospects-read` |
| `master.prospects.write` | `MASTER_PROSPECTS_WRITE` | `master-prospects-write` |
| `master.prospects.import` | `MASTER_PROSPECTS_IMPORT` | `master-prospects-import` |
| `master.prospects.convert` | `MASTER_PROSPECTS_CONVERT` | `master-prospects-convert` |
| `master.prospects.retention.admin` | `MASTER_PROSPECTS_RETENTION_ADMIN` | `master-prospects-retention-admin` |

Remaining conceptual slugs in PRS security contract (export, AI, lifecycle, assign, contact_policy) are **catalog-only** until their routes land.

## Enforcement

- **Runtime guard:** `MasterProspectsPermissionGuard` on `ProspectsController`.
- **`MASTER_ADMIN`:** full bypass (no DB grant).
- **Delegates:** active `user_platform_permission_grants` row **and** matching JWT claim (re-resolved from DB on token refresh per USR-P2).
- **MFA (P3-006):** `MasterAdminMfaGuard` on mutations for `MASTER_ADMIN`; `MasterProspectsDelegateMfaGuard` when `IAM_MFA_MASTER_PROSPECTS_DELEGATE_ENABLED=true` (default **false**, owner-gated arm). Step-up actions: catalog mutations → `MASTER_PLATFORM_SETTINGS`; convert → `MASTER_ORGANIZATION`.

## Grant / revoke APIs

**Deferred in P3-005.** No new HTTP grant/revoke routes (contrast: `master-billing` on `security-governance.controller.ts`). Grants may be inserted operationally until a future USR/PRS unit adds governed grant/revoke APIs.

## Migration

`backend/prisma/migrations/20261223180000_prs_p3_u005_master_prospects_platform_permissions/migration.sql` — additive enum values only.

## PRS evidence cross-links

- [`architecture/prospects/evidence/P3_U005_IMPLEMENTATION_EVIDENCE.md`](../../prospects/evidence/P3_U005_IMPLEMENTATION_EVIDENCE.md)
- [`architecture/prospects/evidence/P3_U005_INDEPENDENT_ARCHITECTURE_REVIEW.md`](../../prospects/evidence/P3_U005_INDEPENDENT_ARCHITECTURE_REVIEW.md)