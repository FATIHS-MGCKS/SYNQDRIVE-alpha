# WBI P1 — Billing and Usage Contract

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — contract design only |
| **Implementation** | **NOT AUTHORIZED** |
| **Billing authority** | [`architecture/billing-saas/`](../../billing-saas/) — **consume only**; WBI does not own catalog, price versions, or Stripe sync |
| **Owner binding** | OD-WBI-002 — runtime `addon.whatsapp` enforcement |

## 1. Purpose

Define how WBI **consumes** Billing/Pricebook entitlement signals, which **metering events** WBI proposes to emit, and which **commercial parameters** remain **Owner-open** until Billing publishes meters in catalog.

**P0 gap:** `addon.whatsapp` resolved in `entitlement-resolver.service.ts` but **not** enforced on WhatsApp/Communication APIs (WBI-P0-006).

## 2. Entitlement consumption (binding target)

| Concern | Owner of truth | WBI behavior |
|---------|----------------|--------------|
| Feature key | Billing catalog | **`addon.whatsapp`** (maps from `BillingAddonKey.WHATSAPP`) |
| Resolver API | Billing `entitlement-resolver` | WBI **calls**; does not duplicate resolver logic |
| Enforcement point | WBI + Communication guards | **Fail-closed** on config mutation, outbound send, worker dispatch, reminder triggers when addon inactive |
| CC independence | OD-WBI-002 | Entitlement loss **must not** block unrelated CC channels (email, telephony, in-app) |

### 2.1 Enforcement surfaces (target)

| Surface | Gate |
|---------|------|
| `organizations/:orgId/whatsapp/*` connect/disconnect/config | Entitlement + RBAC |
| Outbound send (agent, template, reminder, worker) | Entitlement + consent + policy |
| Webhook processing → auto-send path | Entitlement before dispatch enqueue |
| Master Admin diagnostics | Read-only telemetry may remain **explicitly** allowed (Owner-tuned) |

### 2.2 Suspension / expiry (open commercial policy)

OD-WBI-002 requires defining behavior when entitlement expires mid-conversation. **P1 documents options**; Owner must select before implementation:

| Mode | Inbound webhooks | Outbound | Operator read |
|------|------------------|----------|---------------|
| **Hard off** (recommended default) | Ack + quarantine/no projection | Blocked | Read-only per retention policy |
| **Grace read-only** | Persist | Block sends | Allowed |
| **Inbound-only compliance** | Persist for legal hold | Block | Allowed |

**Status:** **OPEN** — record choice in Billing + WBI joint Owner decision at implementation admission.

## 3. Proposed metering events (WBI producer)

Billing owns event schema, aggregation, Stripe usage records, and invoice line mapping. WBI proposes the following **event types** for Pricebook registration:

| Event key (proposed) | When emitted | Suggested dimensions | Notes |
|----------------------|--------------|----------------------|-------|
| `whatsapp.message.outbound.session` | Successful enqueue of session message (24h window) | `organizationId`, `phoneNumberId`, `messageKind=session` | Count at **accepted dispatch** not HTTP 200 alone |
| `whatsapp.message.outbound.template` | **Confirmed billable event** (WBI-OD-COMM-005) | `organizationId`, `phoneNumberId`, `templateName` | **Internal** Meta category retained for cost analytics — **not** separate customer tariff (WBI-OD-COMM-003 **OPTION A**) |
| `whatsapp.message.inbound.received` | Durable ingest after idempotency | `organizationId`, `phoneNumberId` | Optional meter — **OPEN** (inbound-only pricing?) |
| `whatsapp.number.active` | Monthly active configured number | `organizationId`, `phoneNumberId` | Aligns with OD-WBI-001 multi-number |
| `whatsapp.automation.auto_reply.sent` | Policy-approved auto-send | `organizationId`, `intent` | Distinct from human sends — **OPEN** |

**Emission point (target):** transactional outbox or dispatch worker **after** durable acceptance—aligned with OD-WBI-007 ([`MIGRATION_CUTOVER_STRATEGY.md`](MIGRATION_CUTOVER_STRATEGY.md)).

### 3.1 Idempotency for billing

Each meter record carries `idempotencyKey` derived from `WhatsAppMessage.id` or worker job id—Billing dedupes aggregates.

## 4. Open commercial parameters (explicitly unset in P1)

| Parameter | Question | Default stance |
|-----------|----------|----------------|
| Per-message vs per-number vs flat addon | Pricing model | Addon gate + optional usage meters |
| Customer message tariff | Unified vs per-category | **APPROVED:** unified customer tariff per Pricebook — [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) WBI-OD-COMM-003 |
| Inbound metering | Billable? | **APPROVED:** not customer-billable by default (WBI-OD-COMM-002) |
| Failed/uncertain dispatch (DISPATCH_UNCERTAIN) | Billable? | **APPROVED:** not billable without confirmed event (WBI-OD-COMM-005) |
| Multi-number | Commercial allowance | **APPROVED policy** WBI-OD-COMM-004 — numeric limits **OPEN** in [`p2/OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md`](../p2/OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md) |
| Trial / sandbox orgs | Meter suppression | Billing trial flags — **consume** |

## 5. Integration sequence

1. Billing publishes canonical **meter definitions** + entitlement enforcement contract.
2. WBI adds guards referencing **single** resolver entry (no forked entitlement tables).
3. Worker pipeline emits meters post-acceptance ([`VERIFICATION_ACCEPTANCE_CONTRACT.md`](VERIFICATION_ACCEPTANCE_CONTRACT.md) billing contract tests).
4. Master Admin surfaces read-only usage vs entitlement (foreign FEUX/Billing UI).

## 6. Dependencies

| Workstream | Status | Register row |
|------------|--------|--------------|
| Billing / Pricebook P7+ | Meter + enforcement schema | [`CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) |
| IAM | Permission keys stable | Same |
| Organizations | Tenant lifecycle on disconnect | Same |

## 7. Non-goals

- WBI does **not** implement subscription billing, Stripe webhooks, or price book editing.
- WBI does **not** invent placeholder prices in architecture docs.