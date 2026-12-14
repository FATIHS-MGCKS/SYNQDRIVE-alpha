# STI P1 — SUB cross-workstream handoff (closeout)

**SUB_CROSS_WORKSTREAM_HANDOFF_READY:** **YES**

## Responsibility split

| Domain | SUB owns | STI owns |
|--------|----------|----------|
| Subscription lifecycle intent | Commands, status UX, OBS-001 display sources | Provider sync, webhooks, orchestrator (STI-F002, F003, F021) |
| Discounts | `BillingDiscount` authority, OBS-005 semantics | Coupon create/attach projection (STI-F004) |
| Payment methods | MA shell + tenant UX (OBS-007, OBS-010) | Portal/SetupIntent APIs, mirrors (STI-F010, F011) |
| Invoices | Tenant drawer/error copy (OBS-009) | Mirror + hosted URL (STI-F012–F015) |
| Cancellation state | Contract actions UX | Stripe `cancel_at_period_end` projection |
| Product entitlements | `OrganizationProduct` assign policy (OBS-002, STI-F026) | **No** Stripe on assign (verified boundary) |

## Finding-driven SUB actions

| Finding | SUB action |
|---------|------------|
| STI-F004 | Define discount→provider contract (100%, validTo, renewal); accept REAL_STRIPE_TEST_MODE cases |
| STI-F021 | Ensure UI uses domain `cancel_scheduled` / displayState, not raw `BillingStatus.ACTIVE` alone |
| STI-F010 / F011 | Wire SetupIntent or document portal-only; mount MA PM tab or remove dead APIs |
| STI-F015 | Map distinct invoice errors in tenant UI |
| STI-F026 | Entitlement vs subscription policy (HF-004) — not STI Stripe work |

## Shared interfaces (STI verified facets)

See `STI_P1_SHARED_INTERFACE_COVERAGE.json` — especially **G-01** (outbox identity STI-F003), **G-03** (dual plane), **G-04** (HTTP clients).

## Preserved workstreams

- **EXISTING_PRICEBOOK** — catalog v2 consumer gate (STI-F005); STI must not arm consumer outside Pricebook release authority.
- **EXISTING_DASHBOARD / EXISTING_KPI** — financial KPI contracts unchanged.

**No** runtime contract changes authorized in P1.