# P4-PR3 — identities / memberships section

| Field | Value |
|-------|-------|
| Phase | P4 |
| Inventory | P4-PR3 |
| Acceptance | P4-ID-01, P4-ID-02 |
| Predecessor | P4-PR2 merged `main` @ `e1dae37e7` |
| PR | _pending_ |
| Production | **DENIED** |

## Deliverables

- `master-dashboard-read-model/identities/` — shared identity metrics util + identities section reader
- Composer `identities` section + Redis cache slot; organizations section reuses shared util
- `master-dashboard-identities.p4-pr3.spec.ts`; envelope schema adds `identities` slot

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
```