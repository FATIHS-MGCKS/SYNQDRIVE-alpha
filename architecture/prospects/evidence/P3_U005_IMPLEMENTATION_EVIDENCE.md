# PRS-U-P3-005 — implementation evidence

**Unit:** IAM permission slugs + guards coordination  
**Base:** `main` @ `7322928d3` (post #2897 / #2898 tip)

## Delivered

| Artifact | Role |
|----------|------|
| Prisma migration `20261223180000_prs_p3_u005_master_prospects_platform_permissions` | Five `PlatformPermissionKey` enum values |
| `master-prospects-platform-permission.catalog.ts` | Conceptual slugs + wired key map |
| `MasterProspectsPermissionGuard` + `RequireMasterProspectsPermission` | Delegate DB grant + JWT claim; MA bypass |
| `prospects.controller.ts` | Per-route permission metadata; removed `@Roles('MASTER_ADMIN')` |
| `platform-permission.constants.ts` / `.service.ts` | JWT map + `assertKnownPlatformPermissionJwtValues` |
| IAM consumer | [`USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md`](../../users-and-invites/evidence/USR_PR_PRS_P3_U005_MASTER_PROSPECTS_PLATFORM_PERMISSIONS.md) |

## Validation

```bash
cd backend && npx prisma generate
npx jest \
  src/shared/auth/master-prospects-permission.guard.spec.ts \
  src/modules/prospects/prospects-platform-permission.http-security.spec.ts \
  src/modules/prospects \
  src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts \
  --runInBand
bash architecture/scripts/validate-module-registry.sh
```

## Deferred

- Grant/revoke HTTP for prospects keys (operational DB grants until USR ships APIs).
- Delegate MFA catalog (**PRS-U-P3-006**).