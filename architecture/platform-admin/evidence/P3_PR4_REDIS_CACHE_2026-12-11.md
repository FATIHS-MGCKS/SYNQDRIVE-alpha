# P3-PR4 — Redis read-model cache evidence

| Field | Value |
|-------|-------|
| DAG item | P3-PR4 |
| Predecessor | P3-PR3 merged @ `c548fda38b3674346c9c43ec4871b881bebf84e7` |
| Normative | [`MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md`](../plans/MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md) |
| Acceptance | `P3-CACHE-01`, `P3-CACHE-02` |

## Scope

- `backend/src/modules/platform-admin/master-dashboard-read-model/cache/**`
- `MasterDashboardReadModelCacheService`: `md:v2:{version}:{section}:{identityFingerprint}:{paramHash}` keys; `md:v2:gen:{section}` generation fence; fail-closed bypass on invalidation publish failure.
- `MasterDashboardReadModelComposer`: optional Redis-backed **technical** section cache when `composeEnvelope({ cache: { identity } })` is supplied (HTTP identity wiring deferred to P3-PR7 legacy API PR).
- Tests: `master-dashboard-cache-security.p3.spec.ts` in `npm run test:master-dashboard-v2-contract`.

## Validation

```bash
cd backend && npm run test:master-dashboard-v2-contract
```

Independent review: follow-up evidence file (not self-certified).