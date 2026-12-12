# WBI-P0 — Findings Register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P0_CURRENT_STATE_AND_AUTHORITY_AUDIT` |
| **Baseline SHA** | `a5633a649bfbe018fcb4a07a684f38c8af5daf91` |
| **Total findings** | **36** |
| **CRITICAL** | **0** |
| **HIGH** | **9** |
| **MEDIUM** | **19** |
| **LOW** | **8** |

**Verification legend:** `REPO_VERIFIED` | `UNVERIFIED` | `NOT_APPLICABLE`

---

## HIGH

| ID | Area | Finding | Evidence | Verification |
|----|------|---------|----------|--------------|
| WBI-P0-001 | Outbound | Template/reminder dispatch may persist `SENT` without Meta `providerMessageId` — weak status reconciliation | `whatsapp.service.ts` dispatch template path; `whatsapp-booking-reminder.service.ts` | REPO_VERIFIED |
| WBI-P0-002 | Ops | WhatsApp env contract missing from `backend/.env.example` (`WHATSAPP_CLOUD_*`, per-org tokens, projection flags) | `whatsapp.config.ts`, `whatsapp-provider.service.ts`, `.env.example` grep | REPO_VERIFIED |
| WBI-P0-003 | Webhooks | GET verify flow expects `phone_number_id` query param; Meta standard challenge may not supply it | `whatsapp-webhook.controller.ts`, `whatsapp-webhook.http-security.integration.spec.ts` | REPO_VERIFIED |
| WBI-P0-004 | Tenancy | `phone_number_id` indexed but not unique; webhook routing uses `findFirst` → ambiguous org if IDs collide | `schema.prisma` `OrgWhatsAppConfig`; `whatsapp-webhook.service.ts` | REPO_VERIFIED |
| WBI-P0-005 | Reliability | No WhatsApp-specific async worker/outbox; sync Graph calls + Meta redelivery only | `grep` workers/outbox; contrast voice webhook queue | REPO_VERIFIED |
| WBI-P0-006 | Billing | `addon.whatsapp` resolved in billing only — **not** enforced on WhatsApp/Communication APIs | `entitlement-resolver.service.ts`; route grep | REPO_VERIFIED |
| WBI-P0-007 | Onboarding | No self-service Meta OAuth/Embedded Signup; tokens via env + boolean flags on config API | `connect-whatsapp.dto.ts`, `whatsapp-provider.service.ts` | REPO_VERIFIED |
| WBI-P0-008 | Multi-number | One `OrgWhatsAppConfig` per org (`organizationId @unique`) — no multi-WABA/number model | `schema.prisma` | REPO_VERIFIED |
| WBI-P0-009 | Webhooks | Duplicate `phone_number_id` across active orgs breaks tenant isolation for inbound events | Same as 004 | REPO_VERIFIED |

## MEDIUM

| ID | Area | Finding | Evidence | Verification |
|----|------|---------|----------|--------------|
| WBI-P0-010 | Inbound | Webhook parser omits audio/video/sticker/interactive/button types | `meta-whatsapp-cloud.provider.ts` `parseWebhook` | REPO_VERIFIED |
| WBI-P0-011 | Provider | Stale “STUB” comment vs `isStub: false` | `meta-whatsapp-cloud.provider.ts` header | REPO_VERIFIED |
| WBI-P0-012 | Templates | No Meta Graph template create/submit/sync — local drafts only | `whatsapp-template.service.ts` | REPO_VERIFIED |
| WBI-P0-013 | Webhooks | No first-party replay/DLQ for failed `WhatsAppWebhookEvent` rows | `whatsapp-webhook.service.ts`; health backlog only | REPO_VERIFIED |
| WBI-P0-014 | Webhooks | Race on `P2002` event insert → silent skip without explicit retry job | `whatsapp-webhook.service.ts` | REPO_VERIFIED |
| WBI-P0-015 | Outbound | Synchronous dispatch blocks HTTP handlers / reminder endpoints | `whatsapp.service.ts` send paths | REPO_VERIFIED |
| WBI-P0-016 | Outbound | `reconcileOutboundProviderResult` not wired to automated job after `DISPATCH_UNCERTAIN` | `whatsapp.service.ts`, integration spec | REPO_VERIFIED |
| WBI-P0-017 | Automation | `WhatsAppAutomationHooksService` exported but unwired; reminders API-triggered only | `whatsapp-automation-hooks.service.ts`, `whatsapp.module.ts` | REPO_VERIFIED |
| WBI-P0-018 | Admin UX | Master/platform copy implies simulate blocks all sends; only gates `simulateIncoming` | `platform-integrations.service.ts` vs `whatsapp.service.ts` | REPO_VERIFIED |
| WBI-P0-019 | Credentials | Global `WHATSAPP_CLOUD_*` fallback blurs tenant-owned vs platform-managed credentials | `whatsapp-provider.service.ts` | REPO_VERIFIED |
| WBI-P0-020 | Secrets | `webhookVerifyToken` stored plaintext in Postgres | `schema.prisma`, `update-whatsapp-config.dto.ts` | REPO_VERIFIED |
| WBI-P0-021 | Lifecycle | `WhatsAppProviderStatus.CONNECTED`/`ERROR` enums largely unused vs `isConnected` | `whatsapp.service.ts` connect flow | REPO_VERIFIED |
| WBI-P0-022 | IAM | Connect/disconnect (`data-authorization.manage`) split from inbox (`communication.*`) — least-privilege friction | `whatsapp.controller.ts` | REPO_VERIFIED |
| WBI-P0-023 | IAM | Booking reminder endpoints use `bookings.write` not `communication.write` | `whatsapp.controller.ts` | REPO_VERIFIED |
| WBI-P0-024 | Coupling | Direct `prisma.booking` in matcher/context/quick-actions/reminders bypasses rental invariants | Multiple `whatsapp-*.service.ts` | REPO_VERIFIED |
| WBI-P0-025 | AI structure | Quick actions / Communication executor depend on `WhatsAppAi*` graph for non-LLM flows | `whatsapp-quick-actions.service.ts`, `communication-quick-action.executor.ts` | REPO_VERIFIED |
| WBI-P0-026 | FEUX/i18n | KPI/wizard/settings hardcoded EN; `whatsapp.*` keys orphaned for 7 locales | `frontend/src/rental/components/whatsapp/*` | REPO_VERIFIED |
| WBI-P0-027 | Tests | No test for Meta GET verify without `phone_number_id` | webhook integration specs | REPO_VERIFIED |
| WBI-P0-028 | Policy | Service window logic partially placeholder vs Meta 24h customer care window | `whatsapp-message-policy.service.ts` | REPO_VERIFIED |

## LOW

| ID | Area | Finding | Evidence | Verification |
|----|------|---------|----------|--------------|
| WBI-P0-029 | Provider | `markRead` implemented, never called | `meta-whatsapp-cloud.provider.ts` | REPO_VERIFIED |
| WBI-P0-030 | Webhooks | Processing errors still return HTTP 200 to Meta | `whatsapp-webhook.controller.ts` | REPO_VERIFIED |
| WBI-P0-031 | Privacy | Full webhook payload JSON retained; retention policy not defined in module | `WhatsAppWebhookEvent.payload` | REPO_VERIFIED |
| WBI-P0-032 | Legacy | Legacy HTTP idempotency hashes content-only | `whatsapp-legacy-http-compatibility.service.ts` | REPO_VERIFIED |
| WBI-P0-033 | Metrics | Platform integration counts `providerStatus: CONNECTED` but connect sets `CONFIGURED` | `platform-integrations.service.ts` | REPO_VERIFIED |
| WBI-P0-034 | Persistence | Global unique `providerMessageId`/`externalEventId` — cross-tenant collision theoretical | `schema.prisma` | REPO_VERIFIED |
| WBI-P0-035 | IAM | `ai-assistant` → `communication` permission bridge still active | `communication-permission.constants.ts` | REPO_VERIFIED |
| WBI-P0-036 | Tests | Live Graph HTTP not contract-tested in provider unit tests | `meta-whatsapp-cloud.provider.spec.ts` | REPO_VERIFIED |

---

## Authority ownership (findings)

| Owner authority | Finding IDs |
|-----------------|-------------|
| **WBI / whatsapp** | 001–005, 010–012, 015–017, 024–025, 027–031, 033–036 |
| **Communication Center** | 005 (projection), 013 (health backlog), 025 |
| **Billing / Pricebook** | 006 |
| **IAM / Users** | 022–023, 035 |
| **Platform Master Admin** | 018 |
| **FEUX / i18n** | 026 |

---

## Owner decision traceability (approved 2026-12-12)

**Register:** [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md). Approvals define **target architecture** only — **no** finding is closed by documentation.

| Finding | Primary OD | Open after approval |
|---------|------------|---------------------|
| 001, 005, 013–016 | OD-WBI-007 | YES |
| 002, 007, 012 | OD-WBI-003 | YES |
| 003, 004, 009, 030 | OD-WBI-006 | YES |
| 006, 022, 023 | OD-WBI-002 | YES |
| 008 | OD-WBI-001 | YES |
| 025, 026 | OD-WBI-004, OD-WBI-005 | YES |
| All others | See [`evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md`](evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md) | YES (hygiene / deferred) |