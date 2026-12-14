# CBE P0 — SUB deep-audit handoff (proposed)

**Subscription & Contract Management (SUB)** — commercial intent, lifecycle, org-specific conditions, product entitlement derivation, MA + org billing UX.

## Dual entitlement plane (preserved — explicit SUB ownership)

| Plane | Artifact | Role |
|-------|----------|------|
| **Operational licensing** | `OrganizationProduct`, `POST admin/products/assign`, `ProductLicenseGuard` | Feature/route access from catalog assign (**platform-product-catalog**) |
| **Commercial contract** | `BillingSubscription`, `BillingSubscriptionItem`, `BillingEntitlementResolver` | Subscription lifecycle + contract-derived entitlements (**billing-saas**) |

**SUB must trace end-to-end (no implementation in P0):**

- Assignment paths: MA `OrganizationProductsTab` vs `MasterSubscriptionController` assign rental/fleet.
- Cancellation: `BillingSubscription` status `CANCELLED` vs still-`ACTIVE` `OrganizationProduct`.
- Productive access after cancellation: which APIs use **ProductLicenseGuard** vs **BillingEntitlementResolver**.
- Owner **OBS-002**, **OBS-003** acceptance criteria.

**STI** owns Stripe subscription/customer mirror **sync** when commercial state changes; SUB owns **intent** and DB contract state before/at handoff to STI (see G-01 in `CBE_P0_SHARED_INTERFACE_REGISTER.md`).

## Objectives

1. Trace full lifecycle: draft → assign rental/fleet → activate → pause → cancel → reactivate (all entry points).
2. Reconcile **Products assign** vs **subscription assign** vs guards (OBS-002, OBS-003, HF-004, HF-012) per dual-plane table above.
3. Validate individual discounts (percent/fixed, 100%, validity windows) — MA drawer + persistence.
4. Unify UX narrative: org detail billing tab, Billing Control Center, Contract Actions drawer (OBS-006).
5. Tenant billing E2E: performance, invoice drawer, subscription overview (OBS-008, OBS-009).
6. Close legacy mutation paths (#HF-011 `POST /billing/subscriptions`).

## Included surfaces

Master: CBE-INV-0057–0062, 0060–0061; Backend: 0003, 0005–0007, 0014, 0018–0019, 0021, 0023, 0027–0028; Tenant: 0066–0069, 0116–0117, 0120; Models: subscription, item, discount, command.

## Excluded

- Stripe wire protocol depth — **STI** (hand off at shared interfaces).
- Canonical price **definition** — **EXISTING_PRICEBOOK_WORKSTREAM**.
- Rental finance invoices / Connect — out of scope.

## Owner observations

All OBS-001 through OBS-011 except pure Stripe wire issues (shared with STI).

## Historical findings

HF-004–006, HF-011–013, open 2B.x drafts #966–#974.

## Specialized audit packages (proposed)

| Package | Focus |
|---------|--------|
| SUB-A01 | Command + lifecycle state machine |
| SUB-A02 | **Dual entitlement plane:** `OrganizationProduct` + `ProductLicenseGuard` vs `BillingSubscription` + `BillingEntitlementResolver`; OBS-002/003; post-cancel access |
| SUB-A03 | Discounts & commercial overrides |
| SUB-A04 | MA UX coherence (drawer, control center, org tab) |
| SUB-A05 | Tenant billing UX + i18n |
| SUB-A06 | Entitlement resolver vs migration registry |
| SUB-A07 | Legacy path deprecation |

## Required runtime evidence

- Owner-designated test org (not F.S Mobility in P0) with scripted lifecycle scenarios.
- Playwright tenant billing suite (gap HF-013).
- MFAs for `MASTER_SUBSCRIPTION` / `MASTER_BILLING` delegate scenarios.

## Negative-path verification

Assign product without active subscription; cancelled + assign rental; discount past validity; cross-org API spoofing.

## Shared dependencies

Outbox → STI; pricebook assignability → EXISTING_PRICEBOOK; IAM delegate → Users & Invites.

## Preliminary acceptance criteria

- Single documented mutation authority per transition; legacy paths removed or fenced.
- Owner acceptance matrix for OBS-001–011 with pass/fail evidence.
- Entitlement plane strategy: target state vs interim dual plane explicit.

## Uncertainties

Whether production enforces P7 certification behaviors — **UNVERIFIED**.

**SUB_DEEP_AUDIT_HANDOFF_READY:** **YES** (pending Owner authorization).