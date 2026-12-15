# P6-PR5 — Backup / recoverability presentation

| Field | Value |
|-------|-------|
| Phase | P6 |
| Inventory | P6-PR5 |
| Acceptance | P3-SIG-16, P3-SIG-18, P3-SIG-19, P6-ACT-02, P6-BAK-01; regression P6-BAK-02 |
| Predecessor | P6-PR4 merged on `main` @ `c8bd884d9` |
| Base | `main` @ `c8bd884d9` |
| Production | **DENIED** |

## Deliverables

- `resilience` read-model section (`MasterDashboardResilienceSectionReader`) with operational signal rows **16–19**.
- Presentation DTO from `readMasterDashboardResilienceStatus` + `PlatformOpsAlertmanagerService` summary (read-model scoped; no `PlatformDashboardService` import).
- Contract: `resilience.schema.json` + fixture; envelope schema `resilience` slot.
- **P6-BAK-02:** `backupThresholdPolicy` + row-17 details document **PAD-CON-003_OPEN** (26h/72h code vs 48h alert).
- Tests: `master-dashboard-resilience.p6-pr5.spec.ts`.

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
bash architecture/scripts/validate-module-registry.sh
```

Independent review: attestation PR after feature merge.