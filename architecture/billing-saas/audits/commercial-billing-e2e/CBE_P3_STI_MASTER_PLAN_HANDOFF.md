# CBE-P3 — STI master plan handoff

**For:** STI-P2 master planning (not admitted). **Do not implement** without separate authorization.

## Approved commercial policy alignment (STI)

Same semantics as SUB — **OPD-01 / OPD-02** (`CBE_P3_COMMERCIAL_POLICY_OWNER_RECORD.md`):

- Stripe **Smart Retry** integration for eligible automatic retries (does not override SUB grace authority).
- Ingest **payment failure / settlement** webhooks and financial events; surface evidence to SUB grace engine.
- **Do not** override Stripe financial facts with local grace policy.
- Discount **projection** per OD-003; **Test Mode** certification (not production symptom proof for SUB-F-030).
- No permission or free-license **grants** (SUB/IAM).

## Scope owned by STI

- Stripe SDK/API version explicit policy (STI-F001).
- Account TEST/LIVE isolation (F019).
- Webhook ingest, validation, dedup, DLQ, replay (F006–F007, F002).
- **WebhookLifecycleAdapter** → SUB commands (F003, OD-005).
- Outbound sync listener with fixed aggregateId contract (F003).
- Discount **projection** only — no commercial discount SSOT (F004, OD-003).
- Catalog sync worker for **published** Pricebook releases (OD-006).
- SetupIntent, Portal, PM webhooks (F010–011, OD-004).
- Invoice/payment mirrors (F012–016).
- Reconciliation jobs (F017–F018).
- Observability, structured logs, financial safety cleanup in Test Mode (F024–025).

## Prerequisites

- **`CBE-GATE-SF1`** complete (`CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`).
- Contract SSOT: `CBE_P3_SHARED_CONTRACT_SCHEMAS.md` — **review only**; SUB implements type barrel.
- Phase A integrity merged before discount/catalog projection production.

## Parallel safe (after Phase A)

- API version pin, mirror schema hardening, Test Mode harness scaffolding.

## Certification

- Genuine Stripe Test Mode per `CBE_P3_JOINT_ACCEPTANCE_ARCHITECTURE.md` bundle C/D/F.

## Shared components (coordinate with SUB)

- Webhook adapter, outbox consumer, discount projection DTOs — **SUB owns review** on commercial semantics.

**STI_MASTER_PLAN_HANDOFF_READY:** YES