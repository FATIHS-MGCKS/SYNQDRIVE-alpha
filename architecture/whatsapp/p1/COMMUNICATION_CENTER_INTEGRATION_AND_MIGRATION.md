# WBI P1 — Communication Center Integration & Migration Contract

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Owner decision** | **OD-WBI-005** — Controlled Communication Center migration (**B→A**, **APPROVED**) |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **Canonical inbox authority** | Communication Center (`architecture/communication/`) |
| **WBI transport authority** | WhatsApp module (`backend/src/modules/whatsapp/`) |

## 1. Purpose

Define how WhatsApp events and operator actions integrate with Communication Center (CC) as the **single canonical** conversation and inbox authority, including projection feature flags, producer gates, legacy inventory, and phased cutover — without permanent dual-write or a second inbox.

**P0 baseline:** [`../CURRENT_STATE.md`](../CURRENT_STATE.md) §7; findings **WBI-P0-005**, **WBI-P0-026**.

## 2. Authority split (binding target)

| Concern | Owner | Must not |
|---------|--------|----------|
| Meta webhook ingest, Graph send, WABA/number config, native `WhatsApp*` tables | **WBI** | Own CC `CommunicationConversation` as system of record for operator inbox |
| Omnichannel inbox, reply command, attachments shell, operator assignment | **CC** | Verify Meta signatures or hold long-lived Graph tokens |
| Normalized cross-channel event projection | **CC** (`CommunicationProjectionService`) | Bypass WBI policy/consent when sending on WhatsApp |

**Adapter seams (today):**

- `backend/src/modules/communication/adapters/whatsapp/meta-whatsapp-communication.adapter.ts`
- `backend/src/modules/communication/adapters/whatsapp/whatsapp-communication-projection.integration.ts`
- `backend/src/modules/communication/communication-whatsapp-ops.service.ts` (delegates WhatsApp-specific ops to WBI)

## 3. Projection feature flags (repo-verified)

Configuration: `backend/src/config/communication-projection.config.ts`.

| Flag / setting | Env variable | Default behavior (P0) |
|----------------|--------------|------------------------|
| Global projection master | `COMMUNICATION_PROJECTION_RUNTIME_FLAG` (`communication.constants`) | Off unless `=== 'true'` |
| WhatsApp channel projection | `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED` | Off unless explicit `true` **or** global master on |
| Org allowlist | `COMMUNICATION_CENTER_PROJECTION_ORG_ALLOWLIST` | Comma-separated org IDs; empty = all orgs **when** channel flag enabled |
| Runtime gate | `CommunicationProjectionFeatureService.isWhatsAppProjectionEnabled(orgId)` | Combines flags + allowlist |

**OD-WBI-005 target policy:**

1. **Phase B (gated):** Projection **off** by default; enable per org via allowlist after producer contract + CC readiness gates pass.
2. **Phase A (certified default):** After explicit cutover certification, projection **on by default** for entitled orgs; allowlist becomes opt-**out** or retires (Owner choice at certification — document in cutover runbook).

Related P0 gap: **WBI-P0-002** — projection flags absent from `backend/.env.example`; P1 implementation must document operator-facing env contract.

## 4. Producer gates (fail-closed)

Before WBI invokes `WhatsAppCommunicationProjectionIntegration` / `CommunicationProjectionService.projectNormalizedInput`, **all** gates must pass. Failure **must not** create or mutate CC canonical rows (WBI-native persistence may still occur per inbound/outbound policy).

| Gate | Source authority | P0 evidence | P1 target |
|------|------------------|-------------|-----------|
| **G1 — Tenant scope** | Organizations | `OrgScopingGuard` on user APIs | Unchanged; webhook routing per **OD-WBI-006** (verified `phone_number_id` → org) |
| **G2 — Commercial entitlement** | Billing (`addon.whatsapp`) | **WBI-P0-006** — resolver only, routes unguarded | **OD-WBI-002:** runtime guard on WBI + CC WhatsApp paths |
| **G3 — Projection enabled** | CC feature service | Off by default | Staged per §3 |
| **G4 — Org WhatsApp active** | WBI `OrgWhatsAppConfig` | `isConnected` / `isActive` checks on send | Disconnect/suspend blocks **outbound** projection; inbound policy defined in IAM contract |
| **G5 — Producer contract version** | CC + WBI | Adapter tests in `meta-whatsapp-communication.adapter.spec.ts` | Versioned normalized event schema; breaking changes require CC + WBI coordinated release |
| **G6 — No duplicate conversation key** | CC | N/A at full cutover | Idempotent projection keys: `webhookExternalEventId`, `providerMessageId`, reply `idempotencyKey` |
| **G7 — Workflow kill switch (optional)** | Workflow rollout | `workflow-runtime-rollout` org/global `killSwitchWhatsapp` | Blocks **automated** WhatsApp workflow sends; must not silently disable human CC replies without UX surfacing |

**Producer responsibilities (WBI):**

- Emit normalized events for: inbound message/status, outbound send outcomes, conversation metadata updates material to CC threading.
- Map `WhatsAppMessage` / webhook ledger rows to CC actor types (`USER`, `AI_AGENT`, `SYSTEM`) — see `whatsapp.service.canonical-projection.spec.ts`.
- On projection failure after successful provider send: **no second provider send** (verified test **E** in same spec).

**Consumer responsibilities (CC):**

- Persist canonical `CommunicationConversation` / messages / attachments references.
- Route operator reply through `ReplyCommand` → `whatsapp-communication-outbound.adapter.ts` (attachment path today).

## 5. Legacy inventory (must converge)

| Artifact | Role today | P1 migration disposition |
|----------|------------|---------------------------|
| Native tables `WhatsAppConversation`, `WhatsAppMessage`, … | WBI system of record | **Retain** as channel ledger + provider reconciliation store; **not** operator inbox SSOT after cutover |
| `WhatsAppLegacyHttpCompatibilityService` + deprecated routes on `whatsapp.controller.ts` | HTTP compat for pre-CC clients | **Deprecate** on schedule; all new clients use CC APIs |
| Rental URL `?view=whatsapp-business` | Redirect to CC | Keep redirect only ([`architecture/frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md`](../../frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md)) |
| Embedded admin UI `frontend/src/rental/components/whatsapp/*` | Channels / Settings / templates (not inbox) | **Keep** — configuration & readiness, not operational messaging |
| `whatsapp.nav.inbox` i18n keys | Orphaned second-inbox copy | **Remove or repoint** to CC inbox routes in FEUX phase (WBI-P0-026) |
| Dual persistence without projection | Native-only threads invisible in CC | Eliminated per org when **G3** on and backfill complete |

**Non-goals:** Indefinite dual-write (OD-WBI-005 forbids); CC re-implementing Meta webhooks.

## 6. Cutover stages

| Stage | Name | Projection | Operator UX | Data |
|-------|------|------------|-------------|------|
| **S0** | *Current (P0)* | Default **off** | CC inbox + embedded WA admin | Native WA tables authoritative for WA-specific views; CC partial when enabled |
| **S1** | *Producer soak* | Allowlist only | CC inbox; WA admin unchanged | Forward-only projection; reconcile counts / missing threads |
| **S2** | *Backfill & parity* | Allowlist expanded | Regression suite: CC vs native parity for sampled orgs | One-time migration jobs: map `WhatsAppConversation.id` ↔ `CommunicationConversation` external refs |
| **S3** | *Certified default* | **On** for entitled orgs (OD-WBI-005 phase A) | Legacy HTTP routes emit deprecation warnings | New threads **only** via CC canonical IDs for operator actions |
| **S4** | *Legacy drain* | On | Disable `whatsapp.nav.inbox` UX; remove compat HTTP where traffic zero | Native tables = transport/audit; CC = inbox |
| **S5** | *Steady state* | On | Single inbox | Optional retention trim of redundant native previews |

### Cutover entry criteria (S2→S3)

Must be evidenced in a future certification record (not claimed here):

- Producer contract tests green on CI for inbound, outbound, status, attachment reply.
- **OD-WBI-007** async pipeline operational (no silent webhook loss — addresses **WBI-P0-013**, **WBI-P0-030**).
- **OD-WBI-006** central webhook gateway live (no `phone_number_id` query verify dependency — **WBI-P0-003**).
- **OD-WBI-002** `addon.whatsapp` enforced.
- CC operational health dashboards include WhatsApp projection lag metrics (pattern: `communication-operational-health.config.ts` webhook backlog).

### Rollback

- Toggle `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED` off + allowlist clear → stop **new** CC writes; native WBI tables remain source for recovery.
- Rollback **must not** delete CC conversations created during projection (compliance retention).

## 7. Handoff checklist (CC authority updates)

When implementation is Owner-admitted, CC authority must record:

- Producer event schema version and compatibility window.
- Certification attestation for stage S3.
- Any foreign-module migration scripts scope.

WBI authority appends change evidence to [`../research/CHANGE_LEDGER.md`](../research/CHANGE_LEDGER.md) — **not** in this P1 doc pass.

## 8. Traceability

| Item | Reference |
|------|-----------|
| Owner decision | [`../decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) OD-WBI-005 |
| Findings | WBI-P0-005, WBI-P0-026, WBI-P0-006 (entitlement gate) |
| Capabilities | CAP-20, CAP-22, CAP-45, CAP-46 |
| Boundary matrix | [`../WBI_AUTHORITY_BOUNDARY_MATRIX.md`](../WBI_AUTHORITY_BOUNDARY_MATRIX.md) |