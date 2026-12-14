# POPS-P0B — Temporal integrity and history audit

## Root causes verified

| Behavior | Root cause | Classification |
|----------|------------|----------------|
| “0 seconds ago” billing incidents | `detectionTime = input.evaluatedAt`; billing sources copy to `firstSeen`/`lastSeen`; `onsetAuthoritative: false` | **CONFIRMED_DEFECT** (semantics) |
| Age resets on refresh | New `generatedAt` each `loadContext()` / `getIncidentById()` | **CONFIRMED_DEFECT** |
| Alert incidents better times | Use alert `firstSeen`/`lastSeen` when present | **INTENTIONAL_BEHAVIOR** (partial) |
| Timeline repetition | `enrichIncidents` duplicates `summary` in timeline events | **DESIGN_LIMITATION** (F13) |
| UI relative-only | `formatRelativeDe` — no absolute/timezone | **CONFIRMED_CAPABILITY_GAP** (F08) |

## Pipeline (billing example)

1. `BillingAdminService.getOverview()` — aggregate counts (not per-event times for incidents).
2. `buildDashboardIncidents` — sets times to compose clock.
3. `enrichIncidents` — `lastUpdated` / diagnostics timestamp from `lastSeen`.
4. FE drawer — `formatRelativeDe(firstSeen|lastSeen)`.

## Historical information exists but not exposed

- Stripe webhook failure **records** (billing domain) — not bound to incident onset.
- Reconciliation drift **rows** (billing) — count only in overview→incident.
- Poll failure **startedAt** — used in **alert** path, not billing incidents.

## Monitoring evaluation vs occurrence

Rate-based monitoring alerts use query window endpoints as times (`getMonitoringAlerts`) — may be presented as incident onset (**CONFIRMED_CAPABILITY_GAP** — may mislead operators).

## P1 decisions

Timestamp contract (`onsetAuthoritative` enforcement), absolute time in UI, per-source onset policy — `24_` § TIME-*.