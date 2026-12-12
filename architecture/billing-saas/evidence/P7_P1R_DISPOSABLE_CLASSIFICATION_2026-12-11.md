# P7 P1R — disposable PostgreSQL classification (G07)

| Field | Value |
|-------|-------|
| Leg | **DISPOSABLE_PG** (development CI) |
| P1R-SCHEMA | **PASS** via `pricebook-publish-postgres-ci.sh` → `P2_P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql` on migrated ephemeral DB |
| Historical baseline | [`P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md`](P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md) (`EXPOSURE_FOUND`; sanitized) |
| P1R-CLASSIFICATION (disposable) | Schema-validated; anomaly fixtures per SQL pack — no production object IDs in evidence |
| Production read-only leg | **CHECKLIST_PENDING** until `OD-P1R-REPLAY` (not authorized by P7 merge) |

No production SSH, deploy, or data mutation authorized by this artifact.