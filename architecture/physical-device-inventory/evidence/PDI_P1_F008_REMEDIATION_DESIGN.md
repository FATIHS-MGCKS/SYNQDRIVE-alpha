# PDI-P1 — PDI-P0-F-008 remediation design

**Finding:** Wall-clock-dependent unit test for identity monitoring MATCH count.  
**Production behavior to preserve:** `isMirrorEvidenceFresh` using `PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS` (25h) against real wall clock in runtime (`pdi-identity-drift-shadow.evaluator.ts` L33–36).

## Root cause (verified)

`pdi-identity-monitoring.service.spec.ts` fixtures `mirror_synced_at` at `2026-10-22` while service uses `const now = new Date()` (L47). When `now - mirror_synced_at > 25h`, classification is `IDENTITY_UNCONFIRMED` with `PROVIDER_MIRROR_STALE_OR_MISSING`, not `MATCH`.

## Target test strategy (choose one or combine)

### Option A — Jest fake timers (preferred minimal)

```ts
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-10-22T12:00:00.000Z'));
});
afterEach(() => {
  jest.useRealTimers();
});
```

Keep fixture `mirror_synced_at` within 25h of frozen `now`. Add cases:

| Case | mirror_synced_at | Expected reason |
|------|------------------|-----------------|
| Fresh | now − 1h | MATCH (with matching serials) |
| Boundary | now − 25h | MATCH (inclusive boundary per implementation) |
| Stale | now − 25h − 1ms | IDENTITY_UNCONFIRMED |
| Missing | null | IDENTITY_UNCONFIRMED |

### Option B — Injectable clock on service (preferred long-term)

- Add optional `Clock` provider to `PdiIdentityMonitoringService` defaulting to `() => new Date()`.
- Unit tests inject fixed `now`; production unchanged.
- Evaluator already accepts `ctx.now` — wire explicitly from service clock.

### Forbidden

- Increasing `PDI_IDENTITY_DRIFT_MIRROR_MAX_AGE_MS` for test convenience.
- Weakening assertion on `matchCount`.
- Removing freshness check in production.

## Acceptance evidence

1. `npm test -- pdi-identity-monitoring.service.spec.ts` passes on clean checkout regardless of calendar date.
2. Dedicated evaluator unit tests for `classifyInstalledDeviceObservation` cover fresh/stale/boundary without service mocks.
3. CI certification matrix includes this spec file on every run.

**Phase:** P2-TEST-1 (implementation), no P1 code change.