# WBI P1 — Cross-Workstream Dependency Register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — dependency admission register |
| **Implementation** | **NOT AUTHORIZED** |
| **Predecessor** | [`WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md`](../WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md) |
| **Status legend** | **VERIFIED** — repo or Owner evidence supports handoff now · **PROPOSED** — design agreed; foreign deliverable pending · **BLOCKED** — cannot proceed without named Owner/foreign gate |

## 1. Register summary

| Workstream | Abbrev | P1 status | WBI role | Critical path for |
|------------|--------|-----------|----------|-------------------|
| Communication Center | **CC** | **PROPOSED** | Consumer + adapter producer | Canonical inbox, projection, quick actions |
| Outbound Email (EMI) | **EMI** | **VERIFIED** | Parallel channel | No write-scope conflict |
| Voice Assistant Platform | **VAI** | **VERIFIED** | Pattern reference only | Async replay workers (not WA messaging) |
| Merge Orchestration Infrastructure | **MOI** | **VERIFIED** | Process governance | Autonomous merge **denied** unless Owner admits WBI implementation phase |
| Billing / Pricebook | **Billing** | **PROPOSED** | Entitlement consumer | `addon.whatsapp` + meters |
| IAM / Users | **IAM** | **PROPOSED** | Permission consumer | `communication.*` stability, connect vs inbox split |

**Additional (non-register primary):** Organizations (tenant lifecycle), AI Platform (future ports), Workflows (`NOT_STARTED`), Master Admin (platform integrations UI), FEUX/i18n (CC-embedded WA UI).

## 2. Communication Center (CC)

| ID | Dependency | Direction | Status | Notes |
|----|------------|-----------|--------|-------|
| CC-01 | Canonical conversation + reply APIs | CC → WBI projection consumer | **PROPOSED** | OD-WBI-005 B→A; projection gated until CC production readiness |
| CC-02 | `CommunicationQuickActionExecutorService` decoupling from `WhatsAppAi*` | Shared code | **PROPOSED** | Blocks OD-WBI-004 marketing clarity; WBI + CC coordinated PR |
| CC-03 | Operational health backlog for webhook events | CC monitors WBI | **VERIFIED** | `communication-operational-health.*` exists |
| CC-04 | Attachment ingest for inbound media | CC ← WBI webhook | **VERIFIED** | Partial CAP-12 |
| CC-05 | Legacy HTTP deprecation timeline | WBI deprecates | **PROPOSED** | [`MIGRATION_CUTOVER_STRATEGY.md`](MIGRATION_CUTOVER_STRATEGY.md) |

**Admission gate:** CC production certification evidence referenced in Communication authority—not duplicated here.

## 3. EMI (email)

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| EMI-01 | Shared Communication product shell | **VERIFIED** | Separate module; no EMI code in `whatsapp/` |
| EMI-02 | Cross-channel entitlement isolation | **VERIFIED** | OD-WBI-002 explicit non-blocking of email when WA disabled |

**WBI action:** None for P1 docs; avoid coupling email templates to WA meters.

## 4. VAI (voice)

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| VAI-01 | Async webhook worker pattern | **VERIFIED** | Voice module has queue/replay; WA gap P0-005 |
| VAI-02 | WhatsApp Calling handoff (WBI ingress → VAI session) | **PROPOSED** | CAP-32; see [`WHATSAPP_CALLING_VAI_HANDOFF.md`](WHATSAPP_CALLING_VAI_HANDOFF.md); VAI producer contract pending |
| VAI-03 | Click-to-call from WA thread | **PROPOSED** | Optional future; explicit admission required |

## 5. MOI (merge orchestration)

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| MOI-01 | Coordinator V1.1 liveness / merge gates | **VERIFIED** | Active governance on `main` |
| MOI-02 | WBI-P1 doc PR merge | **VERIFIED** | Documentation-only; no implementation merge authority implied |
| MOI-03 | Future multi-PR WBI implementation | **PROPOSED** | Requires Owner-admitted plan + declared write scopes |

**Conflict avoidance:** WBI implementation must not mutate `architecture/merge-orchestration-infrastructure/**` without MOI scope.

## 6. Billing / Pricebook

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| BILL-01 | `addon.whatsapp` catalog key | **VERIFIED** | `entitlement-resolver.service.ts` |
| BILL-02 | Runtime enforcement on routes/workers | **BLOCKED** | P0-006; needs Billing meter contract + WBI guards |
| BILL-03 | Usage meter schema for WA events | **PROPOSED** | [`BILLING_USAGE_CONTRACT.md`](BILLING_USAGE_CONTRACT.md) |
| BILL-04 | Per-number commercial model | **BLOCKED** | Tied to OD-WBI-001 implementation + Owner pricing |

## 7. IAM / Users

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| IAM-01 | `communication:read/write/manage` | **VERIFIED** | WhatsApp controller usage |
| IAM-02 | `data-authorization:manage` for connect | **VERIFIED** | P0-022 friction documented |
| IAM-03 | Reminder endpoints `bookings.write` vs `communication.write` | **PROPOSED** | Harmonize in implementation phase (P0-023) |
| IAM-04 | `ai-assistant` → `communication` bridge | **PROPOSED** | P0-035; deprecate when CC-only paths complete |

## 8. AI Platform (future)

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| AI-01 | `AiIntentProvider` / `AiReplyProvider` implementations | **PROPOSED** | [`AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) |
| AI-02 | Mistral Intelligence Center | **BLOCKED** | **Must not** block WBI non-AI paths |

## 9. Workflows

| ID | Dependency | Status | Notes |
|----|------------|--------|-------|
| WF-01 | `WhatsAppAutomationHooksService` event wiring | **BLOCKED** | Module authority **NOT_STARTED**; P0-017 unwired |

## 10. Write-scope contract (P1 implementation preview)

| Path | Owner | WBI P1 docs | WBI impl (future) |
|------|-------|-------------|-------------------|
| `architecture/whatsapp/**` | WBI | **YES** | YES |
| `backend/src/modules/whatsapp/**` | WBI | NO | YES when admitted |
| `backend/src/modules/communication/**` | CC | NO | Coordinated |
| `architecture/billing-saas/**` | Billing | NO | NO |
| `architecture/communication/**` | CC | NO | Read-only |

## 11. Sequencing dependencies (binding order)

1. **CC-02 / AI decoupling** before public “AI” rename.
2. **OD-WBI-006** webhook gateway before production Meta subscription.
3. **BILL-02** parallel **BILL-03** meter design (shared Owner decision).
4. **OD-WBI-001** schema before multi-number UI.
5. **CC-01** projection default-on only after CC certification.

## 12. Refresh rule

Re-run GitHub open-PR theme search and Billing P7 ledger before **implementation** admission; numbers in P0 matrix are illustrative and drift.