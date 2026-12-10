# PDI-P1 — Verification and certification contract

**Purpose:** Future implementation (PDI-P2+) must satisfy these gates before Owner considers production activation.

## Test layers

| Layer | Scope | Mandatory scenarios |
|-------|-------|---------------------|
| BE unit | Services, evaluator, serializers | F-008 clock tests; mask serialization; drift classification |
| BE integration | Controllers + guards | Role denial; step-up on writes; projection omit for denied plate |
| BE Postgres disposable | `physical-device-inventory-postgres-ci.sh` | Lifecycle + list pagination queries |
| FE Vitest | Hub, drawer components | Error i18n key; column render |
| Playwright | Master Admin | Hub load, filter, pagination, open drawer, mobile viewport |
| Security | Existing PDI security spec + IDOR | Non-Master 403; cross-device id guess |
| MFA | iam-mfa + PDI controllers | Write step-up; document read per gap resolution |
| Feature parity | Matrix checklist | Every P0 **Y** capability |
| i18n | `npm run i18n:check` | 9 locales new keys |
| a11y | Drawer focus | axe / manual keyboard |
| Architecture | `validate-module-registry.sh` | Authority updates in same PR |
| FEUX | `validate-graph.sh` | Master product graph |
| CI | Exact HEAD certification matrix | All critical jobs success |

## Scenario classes

- **Positive:** Authorized Master sees labels, opens drawer, navigates to vehicle.
- **Negative:** Flags off → mutation disabled; unauthorized field absent from JSON.
- **Boundary:** Pagination at limit 200; drift mirror 25h boundary (F-008).
- **Regression:** VDC firewall tests; DIMO mirror write firewall; HM unchanged.

## Certification gates (implementation admission)

1. PDI-P2 plan Owner admission (separate from P1).
2. Technical dependencies PDI-TD-* implemented or fail-closed per Owner policy (nine decisions sealed).
3. Playwright coverage for hub + drawer (closes F-015 partial).
4. No open P1 findings downgraded without evidence.
5. Exact-HEAD CI green on implementation PR.
6. Independent architecture review when required by coordinator governance.
7. Production read-only audit **not** required for merge to main — required for `AUTHORITY_ACTIVE`.

## Security negative test design (documentation only — not executed in P1)

### License plate visibility

- Authorized disclosure only when test harness stubs IAM permission **present** → field in JSON.
- No permission mapping → `licensePlate` absent from list/detail/monitoring/intelligence/history/search.
- No plate embedded in derived `displayLabel` when denied.
- Consistent omission across surfaces in single response batch test.
- Simulated permission revocation → subsequent read omits field.
- Unauthorized cross-nav does not leak plate in error message.

### Intelligence and MFA

- Standard list/detail/summary with valid `MASTER_PLATFORM_SETTINGS` step-up (when enforced).
- Intelligence GET without fresh step-up when classified sensitive → `STEP_UP_REQUIRED`.
- Intelligence GET with valid step-up → 200.
- Expired step-up → rejected.
- Non-Master → 403.
- Manipulated `organizationId`/`vehicleId` on episodes → 404/400 without peer leakage.
- Fail-closed when IAM action unmapped → 503 or guarded deny per IAM standard (design TBD with IAM).

### Vehicle picker

- Authorized search returns bounded set; unauthorized org vehicles excluded.
- Ineligible vehicles (wrong lifecycle) excluded.
- `limit` enforced; deterministic sort across pages.
- Empty `q` and error paths localized.
- Stale client response ignored on mutation (server revalidation uses current DB).
- Direct POST with arbitrary `vehicleId` not in search → rejected if ineligible.
- Concurrent install race → one succeeds per invariant.

### Production write controls

- Write flags off → mutations 403/disabled.
- Read endpoints cannot mutate state.
- Deploy does not flip flags (config characterization test).

## Mock-only evidence rule

Integration and Playwright tests must hit real Nest + Vite behavior where feasible. Evaluator unit tests may be isolated; list projection tests must use service integration with mocked Prisma **only** if disposable Postgres suite covers same SQL paths.