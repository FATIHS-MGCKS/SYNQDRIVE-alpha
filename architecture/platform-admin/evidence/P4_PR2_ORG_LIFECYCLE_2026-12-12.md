# P4-PR2 — org lifecycle + attention

| Field | Value |
|-------|-------|
| Phase | P4 |
| Inventory | P4-PR2 |
| Acceptance | P4-ORG-01, P4-ORG-02, P4-KPI-03, P4-KPI-04 |
| Predecessor | P4-PR1 merged `main` @ `fc68b1958` |
| PR | [#2652](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2652) |
| Production | **DENIED** |

## Deliverables

- `master-dashboard-read-model/organizations/` — lifecycle breakdown, attention (shared util with executive), platform users + memberships/invites
- Composer `organizations` section + Redis cache slot
- `master-dashboard-organizations.p4-pr2.spec.ts`

## Verification

```bash
cd backend && npm run test:master-dashboard-v2-contract
```