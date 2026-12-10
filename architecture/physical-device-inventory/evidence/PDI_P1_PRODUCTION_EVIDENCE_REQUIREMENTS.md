# PDI-P1 — Production evidence requirements

**Status:** NOT_STARTED · **PDI-P1:** no production access performed  
**Decision:** OD-PDI-005, OD-PDI-004

## Future read-only production audit (authorized separate operation)

### Preconditions

- Owner authorization per [PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md](../../dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md)
- Deployed release SHA recorded
- Read-only operator attestation — no writes, flags, migrations, or restarts

### Evidence to collect

| Item | Method |
|------|--------|
| Release identity | `/api/v1/health` + deployed git SHA |
| Feature flags | `PHYSICAL_DEVICE_INVENTORY_*` write gates documented state |
| Inventory volume | Count `PhysicalDevice` by status (read-only SQL or admin API) |
| Assignment consistency | Sample INSTALLED rows: single active INSTALL |
| Identity monitoring | Live snapshot availability + last DIMO sync timestamp |
| Authorization | Confirm non-Master cannot access PDI routes (black-box) |
| Data minimization | Screenshot/log of API field presence for test device (plate redacted if policy requires) |

### Safety controls

- No `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED` for evidence-only unless deploy explicitly requested.
- No operator script execution on production in evidence pass.
- Minimize PII in evidence artifacts; store in authority `evidence/` with redaction.

### Release boundary

| Gate | Separate from |
|------|----------------|
| Merge to main | Production activation |
| Deploy to VPS | Write flag enablement |
| Read-only audit | Operational pilot |

Update [PRODUCTION_BASELINE.md](PRODUCTION_BASELINE.md) append-only when audit completes — do not claim PRODUCTION_VALIDATED until then.