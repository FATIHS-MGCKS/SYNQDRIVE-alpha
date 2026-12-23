# PRS-U-P3-004 — implementation evidence

**Unit:** Admin CRUD controller + service wiring (DTOs from P3-003)  
**Base:** `main` @ `e7a321698` (post #2895 merge)

## Delivered

| Artifact | Role |
|----------|------|
| `backend/src/modules/prospects/prospects.controller.ts` | MA-guarded routes: list, detail, create, PATCH, DELETE, import, convert; per-route `ValidationPipe` / CRM / import pipes |
| `backend/src/modules/prospects/prospects.service.ts` | `listAdmin`, `findDetailById`, `createFromDto`, `updateFromDto` (CAS `updateMany` when `lockVersion` set), `deleteAdmin`, `importRows` |
| `backend/src/modules/prospects/prospects.module.ts` | Injectable pipe providers for `@UsePipes` class tokens |
| Specs | `prospects-admin-crud.service.spec.ts`; catalog audit HTTP spec updated for renamed service methods |

## Semantics

- **List:** `ListProspectsQueryDto` → filters + page or cursor (`createdAt desc, id desc`; cursor anchor by id).
- **Detail:** `ProspectDetailDto` aggregate with canonical includes.
- **PATCH:** optional `lockVersion` → optimistic update via `updateMany({ id, lockVersion })`; `409 LOCK_VERSION_CONFLICT` on mismatch.
- **DELETE:** hard delete (API_CONTRACT archive/soft-delete deferred — no `deletedAt` on M1 schema; documented residual F2 in independent review).
- **Import:** array body via `ImportProspectsValidationPipe` + `ProspectImportCrmGuardPipe` (unchanged legacy `createMany` semantics).
- **Convert / activity / contacts:** preserved; flat `findById` for legacy helpers.

## Validation

```bash
cd backend && npx jest src/modules/prospects --runInBand
bash architecture/scripts/validate-module-registry.sh
```

## Out of scope (unchanged)

- PRS-AF-004 Organizations duplicate API; P9/production deploy; IAM slug split (P3-005); fine-grained MFA catalog (P3-006); frontend api.prospects (P5).