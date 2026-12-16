# P6-PR6 — Incident identities & same-signal resolution

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR6 |
| Acceptance | **P6-INC-01** (PAD-DEC-014/015) |
| Predecessor | P6-PR5 merged on `main` @ `df8682f93` |
| Base | `main` @ `d7ed637f8` |
| Merged on `main` | `570d1493e` ([#2745](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2745)) |
| Production | **DENIED** |

## Deliverables

- `dashboard-incident-identity.ts` — canonical `{domain}:{signalRow}:{stableKey}` IDs for `buildDashboardIncidents` (mirrored under `shared/platform-operational-status/` for cross-runtime parity).
- Action Center `sourceId` inherits stable projection ids (no presentation-derived keys).
- **PAD-DEC-015:** regression via shared `mergeRetainedCriticalSignals` state machine tests (projection-only).
- **GATE_PHASE_P6_EXIT** manifest gate + `test:master-dashboard-p6-phase-exit` npm script.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
cd backend && npm run test:master-dashboard-p6-phase-exit
bash architecture/scripts/validate-module-registry.sh
```

Independent review + merge attestation + closeout per P6 DAG after feature CI green.