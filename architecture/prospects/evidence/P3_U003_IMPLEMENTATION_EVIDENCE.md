# PRS-U-P3-003 — implementation evidence

**Unit:** DTOs + validation pipes for list/detail/write  
**Base:** `main` @ `6e8266d06d52ea1b372ef1dc9c95d14c89cce6f8` (post #2893)

## Delivered

| Artifact | Role |
|----------|------|
| `backend/src/modules/prospects/dto/*` | List/create/update/import DTOs, read models, CRM guard pipes, import array pipe |
| `prospect.dto.validation.spec.ts` | class-validator + pipe probes |

## Semantics

- **List:** `cursor` + `limit` (max 100); transitional `page` for current service until P3-004.
- **Write:** CRM manual create/update; import row DTO excludes CRM-protected keys; pipes emit `CRM_FIELD_PROTECTED`.
- **Detail:** `ProspectDetailDto` aggregate mapper for service use in P3-004.
- **No controller wiring** in this unit (PRS-U-P3-004).

## Validation

```bash
cd backend && npx jest src/modules/prospects/dto/prospect.dto.validation.spec.ts --runInBand
bash architecture/scripts/validate-module-registry.sh
```