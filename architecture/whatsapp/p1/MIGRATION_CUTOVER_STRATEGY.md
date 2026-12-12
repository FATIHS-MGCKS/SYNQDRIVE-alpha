# WBI P1 — Migration and Cutover Strategy

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — strategy only |
| **Implementation** | **NOT AUTHORIZED** |
| **Baseline** | [`CURRENT_STATE.md`](../CURRENT_STATE.md) @ P0 SHA `a5633a649bfbe018fcb4a07a684f38c8af5daf91` |
| **Owner decisions** | OD-WBI-001 … OD-WBI-007 |

## 1. Principles

1. **No big-bang** production cutover without rollback and feature flags.
2. **Tenant isolation** must improve monotonically—no intermediate state with ambiguous `phone_number_id` routing.
3. **Communication Center** becomes canonical inbox **after** producer contract certified (OD-WBI-005).
4. **Billing enforcement** ships with meter design—not afterthought.
5. WhatsApp remains usable with **automation OFF** and **no LLM** throughout all phases.

## 2. Phase map (target)

| Phase | Name | Primary outcomes | Owner OD |
|-------|------|------------------|----------|
| **0** | P0 baseline | Audit + decisions approved | — |
| **1** | **Hardening & gateway** | Central webhook, unique phone ownership, env/secrets contract | 006, 003 |
| **2** | **Commercial & access** | `addon.whatsapp` guards + IAM harmonization | 002 |
| **3** | **Resilient dispatch** | Outbox/workers, reconcile uncertain states, operator replay | 007 |
| **4** | **Multi-number model** | Child table / accounts; migrate `OrgWhatsAppConfig` | 001 |
| **5** | **CC cutover** | Projection default-on for eligible orgs; legacy HTTP sunset | 005 |
| **6** | **Automation hygiene** | Decouple quick actions; rename `Ai*` surfaces; optional workflow hooks | 004 |
| **7** | **Meta product depth** | Embedded Signup, template Graph sync, interactive messages | 003 |
| **8** | **Future AI attach** | NOOP ports → optional AI authority binding | 004 + AI WS |

Phases may **overlap** in development but **production enablement** respects dependencies in [`CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md).

## 3. Phase 1 — Hardening and gateway (detail)

| Step | From (current) | To (target) | Risk |
|------|----------------|-------------|------|
| 1.1 | GET verify requires `phone_number_id` query | Meta-standard global verify + internal routing | Mis-subscription downtime |
| 1.2 | Non-unique `phone_number_id` index | **Unique partial** index on active rows | Migration on multi-tenant data |
| 1.3 | Inline webhook processing | Durable accept → async process (gateway) | Duplicate handling |
| 1.4 | Plaintext `webhookVerifyToken` | Secret store / encryption | Rotation event |

**Cutover:** dual-verify endpoints during transition **only** with Owner-approved window; then disable legacy verify.

## 4. Phase 2 — Commercial and access

| Step | Action |
|------|--------|
| 2.1 | Add entitlement guard middleware to WA + WA-touching CC ops |
| 2.2 | Define suspension behavior ([`BILLING_USAGE_CONTRACT.md`](BILLING_USAGE_CONTRACT.md)) |
| 2.3 | Align reminder route permissions with communication module |

**Data migration:** none required for entitlement—runtime checks only.

## 5. Phase 3 — Resilient dispatch (OD-WBI-007)

| Step | From | To |
|------|------|-----|
| 3.1 | Sync Graph in HTTP handlers | Enqueue `DispatchWhatsAppMessage` jobs |
| 3.2 | `SENT` without `providerMessageId` | Mandatory provider id or `DISPATCH_UNCERTAIN` |
| 3.3 | No reconcile job | Scheduled reconcile + operator replay UI |
| 3.4 | Meta redelivery only | DLQ + tenant-scoped replay for failed `WhatsAppWebhookEvent` |

**Cutover:** enable workers per org flag; drain synchronous path after soak.

## 6. Phase 4 — Multi-number (OD-WBI-001)

| Step | Action |
|------|--------|
| 4.1 | Introduce `OrgWhatsAppPhoneNumber` (name illustrative) with FK to org |
| 4.2 | Migrate single `OrgWhatsAppConfig` row → default number child |
| 4.3 | Conversation rows bind `phoneNumberId` deterministically |
| 4.4 | CC filters by active number/account |

**Rollback:** keep legacy config reader as compatibility shim until Phase 5 complete.

## 7. Phase 5 — Communication Center cutover (OD-WBI-005)

| Stage | Projection | Legacy HTTP | Operator UX |
|-------|------------|-------------|-------------|
| **5a** | Opt-in flag (current default) | Active | CC inbox + WA settings |
| **5b** | Certified orgs default-on | Compatibility layer | Reconcile delivery state |
| **5c** | All eligible orgs | **Deprecated** → remove | Single inbox authority |

**Reconciliation:** backfill CC threads from `WhatsAppConversation` with idempotent keys; compare delivery statuses.

## 8. Phase 6 — Automation hygiene (OD-WBI-004)

| Step | Action |
|------|--------|
| 6.1 | Extract `WhatsAppDomainReadService`; repoint quick actions + CC executor |
| 6.2 | Consolidate `prisma.booking` lookups into port |
| 6.3 | Schema rename `aiMode` → `automatedReplyMode` (optional migration PR) |
| 6.4 | Default new orgs **OFF**; document upgrade path to SUGGEST_ONLY |

## 9. Phase 7 — Meta depth (OD-WBI-003)

Embedded Signup, template approval sync, interactive message parse/send—**after** credential custody model stable.

**Not in Phase 7:** mandatory BSP adoption (requires separate Owner decision).

## 10. Phase 8 — Future AI attach

Deploy NOOP providers; optional bind to Core AI authority **without** moving Graph send or webhook ingest.

## 11. Rollback patterns

| Feature | Rollback |
|---------|----------|
| Worker dispatch | Feature flag → sync path (short window only) |
| Projection | Disable flag; WBI tables remain authoritative for WA |
| Gateway | Route DNS/webhook URL to previous controller—**Owner runbook** |
| Multi-number | Read fallback to legacy single config |

## 12. Production cutover checklist (template)

- [ ] CI green on requested SHA
- [ ] Meta webhook challenge tested (mocked + staged live)
- [ ] Unique `phone_number_id` verified on staging data
- [ ] Entitlement enforcement spot-check
- [ ] Worker DLQ empty / monitored
- [ ] CC reconciliation sample passed
- [ ] Owner deploy authorization per DSRG

## 13. Traceability

Findings 001–009, 013–017, 024–025 map to phases above—see [`FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md`](FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md).