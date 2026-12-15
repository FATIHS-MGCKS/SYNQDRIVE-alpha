# CBE-P3 — Shared contract schemas (design precision)

**Machine-readable:** `architecture/billing-saas/contracts/cbe/cbe-provider-sync-schemas.v1.json`  
**DTO duplication rule:** Only the **implementation owner** may define TypeScript/Nest DTO classes; consumers import from owner export path.

---

## 1. `LifecycleCommandRequest` (`cbe.lifecycle-command.v1`)

| | |
|--|--|
| **Producer** | STI `StripeWebhookLifecycleAdapter`; STI reconciliation jobs (STI-owned files only) |
| **Consumer** | SUB lifecycle ingress handler (SUB-owned files only) |
| **Idempotency** | `idempotencyKey` = hash(stripeEventId + commandName) for webhooks; UUID v4 for internal jobs |
| **Correlation** | `correlationId` propagated to outbox + logs end-to-end |
| **Ordering** | Reject stale commands when `lockVersion` < current subscription lock |
| **Event origin** | Required; `WEBHOOK` must include `stripeEventId` |
| **TX boundary** | Consumer runs single SUB DB transaction; producer **no** Prisma writes to subscription |
| **Errors** | `REJECTED` + `rejectCode`; adapter maps to DLQ after N retries |
| **Retry** | Transient: exponential backoff; permanent reject: no retry |
| **Compat** | v1 additive fields only; unknown `commandName` → reject |

**Required fields:** see JSON schema.

---

## 2. `LifecycleCommandResult` (`cbe.lifecycle-command-result.v1`)

| | |
|--|--|
| **Producer** | SUB lifecycle handler |
| **Consumer** | STI adapter (metrics/DLQ); optional webhook ack timing |

---

## 3. `SubscriptionChangedOutboxPayload` (`cbe.outbox.subscription-changed.v1`)

| | |
|--|--|
| **Producer** | SUB lifecycle (same TX as mutation) |
| **Consumer** | STI `BillingStripeSyncListener` |
| **Aggregate ID** | **`aggregateId` MUST equal `billingSubscriptionId` (UUID)** — never `sub_*` |
| **Ordering** | `sequence` monotonic per subscription; consumer drops `sequence` ≤ lastApplied |
| **Event origin** | Drives `skipOutboundSync` when loop would echo webhook |
| **Idempotency** | Delivery table keyed by `(outboxEventId, consumerName)` |
| **Retry** | BullMQ / existing outbox worker policies |
| **Compat** | Listener rejects unknown `schemaVersion`; dead-letter with alert |

Resolves: **STI-F003**, **SUB-F-006**, **STI-F002**.

---

## 4. `DiscountProjectionCommand` (`cbe.discount-projection.v1`)

| | |
|--|--|
| **Producer** | SUB discount command handler (post-validation / preview) |
| **Consumer** | STI `StripeDiscountProjectionService` |
| **Idempotency** | `idempotencyKey` per (discountId, operation, validTo snapshot) |
| **Failure** | `failSafeBlockCharges=true` → SUB blocks renewal activation until `RECONCILE_DRIFT` clean |
| **Compat** | New operations require minor version bump |

Resolves: **STI-F004**, **SUB-F-016–019**.

---

## 5. `InvoiceMirrorDTO` / `PaymentMethodMirrorDTO`

| | |
|--|--|
| **Producer** | STI webhook projection services |
| **Consumer** | SUB read APIs + UI (read-only) |
| **Mutations** | None via DTO — UI actions route through STI setup APIs or SUB-orchestrated flows |
| **Errors** | Missing mirror → structured `INVOICE_MIRROR_PENDING` / `PM_NOT_SYNCED` for T2 UX tests |

Resolves: **STI-F012–015**, **SUB-F-021**, **OBS-009/010**.

---

## 6. Catalog publish manifest (reference)

Defined in Pricebook authority; STI consumer accepts **`cbe.catalog-publish-manifest.v1`** (design deferred to Pricebook milestone). **OPD-04** gates **production consumer flag only** — not Test Mode manifest dry-runs.

---

## Contract acceptance tests (design requirements)

| Test ID | Assert |
|---------|--------|
| CAT-01 | Outbox payload rejects `aggregateId` matching `^sub_` |
| CAT-02 | Lifecycle webhook duplicate `idempotencyKey` → `DUPLICATE` |
| CAT-03 | Discount projection failure sets commercial block when fail-safe on |
| CAT-04 | Mirror DTOs never include PAN/CVC |
| CAT-05 | Schema version mismatch → consumer no-op + DLQ |

Implementation: owner workstream adds CI contract test module; peer workstream reviews — **one PR set per change**, not duplicate DTO PRs.

**SHARED_CONTRACT_SCHEMAS_COMPLETE:** YES (v1 design)