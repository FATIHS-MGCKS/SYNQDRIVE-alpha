# PDI — Agent contract (AUDIT_IN_PROGRESS)

## Read-first (substantive PDI work)

1. Root [`AGENTS.md`](../../AGENTS.md)
2. [`architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../SYNQDRIVE_RENTAL_ARCHITECTURE.md) — this module row
3. [CURRENT_STATE.md](CURRENT_STATE.md) · [governance/AUTHORITY_BOUNDARIES.md](governance/AUTHORITY_BOUNDARIES.md)
4. Master Admin FEUX: [`architecture/frontend-ui-ux/products/master-admin/AGENT_CONTRACT.md`](../frontend-ui-ux/products/master-admin/AGENT_CONTRACT.md)
5. Related authorities when touching boundaries: **Vehicle & Device Connectivity**, **Vehicle Onboarding**, **DIMO Integration**, **Vehicle Signal Intelligence**

## Substantive change

Any change to inventory semantics, APIs, Prisma models, Master PDI UI, or cross-navigation contracts is **substantive** for PDI and usually cross-touches **Master Admin UI/UX** when visual.

## Same-PR duties

- Update this authority (relevant artifacts + [research/CHANGE_LEDGER.md](research/CHANGE_LEDGER.md))
- Cross-module authority updates when boundaries change (VDC, VO, DIMO, VSI as applicable)
- `bash architecture/scripts/validate-module-registry.sh`
- Platform-scoped work: append [`PROGRESS_LEDGER.md`](../platform-reorientation/PROGRESS_LEDGER.md)

## Prohibited without Owner scope

- Mutating DIMO/VDC/VO link tables from PDI writes (existing firewall specs enforce in CI)
- Promoting to `AUTHORITY_ACTIVE` without Production read-only gate
- Conflating `PhysicalDevice` inventory rows with `PhysicalDeviceState` connectivity projection

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
cd frontend && npm test -- --run src/master/physical-device-inventory/
cd backend && npm test -- --testPathPatterns=physical-device-inventory
```