# PDI — Production and release boundary contract

| Setting | Value |
|---------|-------|
| PRODUCTION_WRITES | **DEFAULT_OFF** (all implementation phases) |
| PRODUCTION_EVIDENCE | **NOT_STARTED** |
| REGISTRY_STATUS | **AUDIT_IN_PROGRESS** |

Lifecycle vocabulary: [`PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md`](PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md).

## Separated gates

| Gate | Authorized by |
|------|----------------|
| Repository IMPLEMENTED/TESTED/MERGED | Admitted Coordinator + mandatory CI |
| `CERTIFIED_REPOSITORY_SCOPE` | P8 independent review + exact-HEAD CI |
| Production DEPLOYED | DSRG Owner deploy instruction only |
| Production read-only audit | Separate operation per [`../evidence/PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md`](../evidence/PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md) |
| Operational write activation | Explicit Owner + operator attestation |
| AUTHORITY_ACTIVE | MAS + production reconciliation (OD-005) |

PDI merge does **not** authorize deploying unrelated `main` ancestry or arming `PHYSICAL_DEVICE_INVENTORY_*_WRITES_ENABLED`.

## Monorepo release

Coordinate with shared VPS release process; PDI certification is **component-level** within monolith deploy.