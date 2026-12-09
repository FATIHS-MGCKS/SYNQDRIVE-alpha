# HM-F-007 billing precision (Vehicle Onboarding + Billing authorities)

## Question

Is `retroactiveAuthorized: true` on registry activation → `BillingQuantityVehicleIntegration.onVehicleProvisioned` a **defect**, or **intended effective-time accounting**?

## Trace (CONFIRMED on repository)

1. `vehicle-registry-lifecycle-outbox.processor.ts` — `VEHICLE_ACTIVATED` calls `onVehicleProvisioned` with `effectiveAt: validated.occurredAt` and `retroactiveAuthorized: true`.
2. `billing-quantity-vehicle.integration.ts` — forwards `retroactiveAuthorized` to `recordVehicleLicenseAdded`.
3. `billing-quantity.service.ts` — if `isRetroactiveEvent(effectiveAt, recordedAt)` and **not** `retroactiveAuthorized`, throws `RETROACTIVE_NOT_AUTHORIZED`.
4. `billing-quantity-ledger.ts` — `isRetroactiveEvent` = `effectiveAt < recordedAt` (event-time before processing time).

## Semantics (Billing authority — documentation-only conclusion)

| Concept | Assessment |
|---------|------------|
| `retroactiveAuthorized` flag | **INTENDED** gate allowing quantity events when activation **occurredAt** precedes billing processor **recordedAt** — not unauthorized historical backfill by itself |
| Normal vehicle activation billing | **INTENDED** when vehicle is billable-connected at `effectiveAt` |
| Sandbox commercial isolation | **SEPARATE RISK** — same path runs in sandbox tenants on shared DB; quantity may record unless org/billing sandbox policy blocks |

## HM-F-007 register update

- **Do not** classify `retroactiveAuthorized: true` as established defect.
- **Preserve** sandbox verdict driver: activation can create **billing quantity events** (commercial side effect) — severity **HIGH** for sandbox isolation, epistemic **CONFIRMED** path.

## V2B / Billing boundaries

Does not reopen V2B OWN decisions or alter billing contracts. Cross-reference: Vehicle Onboarding outbox owns dispatch; Billing owns quantity semantics.