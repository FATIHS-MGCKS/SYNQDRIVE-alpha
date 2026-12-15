# CBE-P3 — Owner decision record (approved)

**Phase:** CBE-P3  
**Status:** **OWNER_APPROVED** (7/7)  
**Machine register:** `CBE_P3_APPROVED_DECISION_REGISTER.json`  
**Preliminary history:** `CBE_P2_OWNER_DECISION_REGISTER.md` (**PROPOSED_NOT_APPROVED** — preserved, superseded semantically by this record)

Where P2 option letters or recommended wording differ from Owner-approved text below, **this document is authoritative**.

---

## OD-CBE-P2-001 — APPROVED — Option C: Entitlement Bridge Service

- Preserve Product Catalog and Commercial Subscription authorities.
- Establish one canonical productive-access decision policy.
- Reuse existing entitlement infrastructure where suitable.
- Do not introduce a third competing data authority.
- All relevant product access enforcement paths must consume the canonical decision.
- Support legitimate free, trial and authorized special-condition use cases.

**Supersedes P2 preliminary:** Option C recommended as proposal only — now **binding architecture input**.

---

## OD-CBE-P2-002 — APPROVED — Option C: Conditional Product Activation

- Separate administrative product assignment from productive activation.
- Allow product preparation before contract activation.
- Deny productive access without a valid authorized entitlement.
- Active contracts with 100% discounts remain valid commercial contracts.
- Scheduled cancellation preserves authorized access until the applicable contract end.
- Terminal cancellation revokes contract-derived access.
- Administrative suspension overrides normal access grants.
- Free-license exceptions require explicit authorization, scope and audit history.
- Payment failure handling follows an explicitly defined dunning and grace-period policy.

**Supersedes P2 preliminary:** “Hard block assign” recommendation — replaced by conditional activation model.

---

## OD-CBE-P2-003 — APPROVED — Option B: Canonical Discount Authority with Full Lifecycle Synchronization

- SYNQDRIVE SUB owns commercial discount intent.
- STI owns Stripe-compatible provider representation.
- Stripe owns actual payment execution and provider financial facts.
- Support percentage, fixed-amount and 100% discounts.
- Support one-time, time-limited and indefinite discounts.
- Support organization-specific and product/item-specific conditions.
- Cover creation, activation, modification, removal, expiration and renewal.
- Protect existing Pricebook definitions.
- Confirm financial correctness before affected charge-producing operations proceed.
- Prevent unintended undiscounted charges during synchronization failures.
- Detect and reconcile unauthorized external discount changes.
- Preserve commercial classification independently of discount percentage.
- Require genuine Stripe Test Mode acceptance.

Explicit validated Stripe mappings required; document limitations where Stripe cannot mirror scope natively.

---

## OD-CBE-P2-004 — APPROVED — Option C: Hybrid Payment Method Management

- Integrated SYNQDRIVE payment management is the primary UX.
- Stripe Customer Portal remains an alternative.
- Secure embedded Stripe components and SetupIntent flows.
- Card and SEPA subject to account capabilities.
- Customer consent, mandates, SCA and 3D Secure preserved.
- Authorized Master Admin initiation of secure payment setup.
- Secure customer setup handoffs.
- Payment method listing, default selection, replacement and permitted removal.
- Synchronize Master Admin and organization surfaces.
- Never store or expose raw payment credentials.

---

## OD-CBE-P2-005 — APPROVED — Option B: Canonical Lifecycle Authority with Controlled Webhook Adapter

- Validate incoming Stripe events.
- Translate commercial state changes into canonical lifecycle commands.
- Eliminate uncontrolled direct writes to commercial subscription state.
- Preserve Stripe financial facts independently of commercial transition policy.
- Enforce local/provider identifier integrity (incl. outbox `aggregateId` contract).
- Prevent redundant synchronization and webhook feedback loops.
- Handle duplicate, delayed and out-of-order events.
- Idempotency, retries, DLQ and authorized replay.
- Reuse existing outbox, queues, database and reconciliation infrastructure.

---

## OD-CBE-P2-006 — APPROVED — Option B: Controlled Authority-Bound Catalog Synchronization

- Preserve canonical Pricebook authority.
- Preserve existing admitted Pricebook P3–P7 plan and release gates.
- Do not synchronize unpublished drafts into operational Stripe catalog state.
- Synchronize published prices under authorized release conditions.
- Immutable Stripe price semantics and historical contract pricing.
- Volume and graduated tier representation.
- TEST/LIVE isolation; detect catalog mapping divergence.
- Do not independently activate catalog consumer flags.
- Production activation of catalog consumer requires **separate Owner authorization**.

---

## OD-CBE-P2-007 — APPROVED — Option A: Granular Financial Permissions within Existing IAM Authority

- Reuse centralized IAM Permission Engine.
- Extend granular permissions only where missing.
- Preserve identities, role assignments and permission stores.
- Default Deny; Least Privilege; server-side authorization.
- Tenant and organization scope enforcement.
- Step-up MFA for sensitive financial mutations.
- Complete financial audit trails.
- Protect Owner-only production release authorization.
- Never introduce a parallel financial Permission Engine.

**Does not grant** permissions to any existing user.

**OWNER_DECISIONS_RECORDED:** 7/7 (architecture)

---

## Commercial policies (append-only)

**Total Owner approvals:** 9 — see `CBE_P3_OWNER_APPROVAL_REGISTER.json` and `CBE_P3_COMMERCIAL_POLICY_OWNER_RECORD.md` (OPD-01, OPD-02).

OD-CBE-P2-002 payment-failure bullet is satisfied by **OPD-01** (14-day grace policy).