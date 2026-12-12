# WBI P1 — IAM, RBAC & Entitlement Contract

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Owner decision** | **OD-WBI-002** — Runtime `addon.whatsapp` + RBAC (**A+**, **APPROVED**) |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **Principle** | **Consume** Billing and IAM authorities — **no** duplicate entitlement or permission catalog in WBI |

## 1. Purpose

Define how WhatsApp capabilities are gated by **commercial entitlements** and **tenant RBAC**, including actor-action-resource rules and suspension behavior.

**P0 findings:** **WBI-P0-006**, **WBI-P0-022**, **WBI-P0-023**, **WBI-P0-035**.

## 2. Upstream authorities (read-only consumption)

| Authority | Path | WBI consumes |
|-----------|------|--------------|
| **Billing / Pricebook** | `architecture/billing-saas/` | `BillingAddonKey.WHATSAPP` → feature key `addon.whatsapp` via `EntitlementResolverService` |
| **IAM / Users** | `architecture/IAM_*`, `backend/src/modules/users/` | `EffectiveAccessEngine`, `@RequirePermission`, `@RequireCommunicationPermission` |
| **Organizations** | Core tenancy | `OrgScopingGuard`, `organizationId` on all mutations |

**P0 gap:** `resolveEntitlements()` populates `addon.whatsapp` but WhatsApp/Communication routes do not consult it (**WBI-P0-006**).

**P1 target:** Shared **entitlement guard** or middleware invoked by WBI controllers **and** CC WhatsApp outbound paths — implementation owned by coordinated Billing+I AM admission, not a forked feature flag inside WBI only.

## 3. Commercial entitlement

| Feature key | Catalog source | Grants |
|-------------|----------------|--------|
| `addon.whatsapp` | Subscription addon `WHATSAPP` | Channel configure, send/receive, templates, workers |

**Legacy:** `billing-legacy-backfill.service.ts` infers addon from `whatsappConfig.isActive || isConnected` — migration registry lists `addon.whatsapp`.

### 3.1 Entitlement states (target behavior)

| Subscription state | Outbound send | Inbound webhook | Admin configure |
|--------------------|---------------|-----------------|-----------------|
| ACTIVE / TRIALING / CANCEL_SCHEDULED / PAST_DUE (per Billing granting rules) | Allow if RBAC ok | Process per policy | Allow |
| Suspended / expired | Block with explicit error | Queue or accept-only — **Owner policy** to finalize in Billing contract | Read-only diagnostics |
| No addon | Block | Fail-closed or ignore routing — **must not** leak cross-tenant | Hide or upsell |

**OD-WBI-002:** Disabling WhatsApp **must not** block email, SMS, voice, or in-app CC channels.

### 3.2 Master Admin vs Org Admin

| Actor | Entitlement management | WhatsApp technical config |
|-------|------------------------|---------------------------|
| **Master Admin** | Platform billing tools, integration directory | Platform Meta app secrets, simulate, fleet metrics — not tenant inbox |
| **Org Admin** | Purchase addon for org | Connect/disconnect, templates, automation flags |
| **CC Operator** | — | Inbox ops within RBAC |

## 4. RBAC modules

| Module | Decorator / helper | Scope |
|--------|-------------------|--------|
| `communication` | `@RequireCommunicationPermission('read'|'write'|'manage')` | Inbox, reply, most WA ops routes |
| `data-authorization` | `@RequirePermission('data-authorization', 'manage')` | Connect/disconnect (**P0-022**) |
| `bookings` | `@RequirePermission('bookings', 'write')` | Booking reminder endpoints today (**P0-023**) |
| `ai-assistant` (legacy bridge) | `COMMUNICATION_LEGACY_BRIDGE_ENABLED` | One-way: `ai-assistant.*` may satisfy `communication.*` — **not** reverse (**P0-035**) |

**P1 target for reminders:** Align automated rental reminders with `communication:write` **or** documented workflow service account — reduce `bookings.write` coupling unless explicitly justified.

Compat implementation: `backend/src/shared/auth/communication-permission.compat.ts`.

## 5. Actor–action–resource matrix (target)

Legend: **E** = requires `addon.whatsapp`; **R** = RBAC level; **M** = Master-only.

| Actor | Action | Resource | E | R / permission |
|-------|--------|----------|---|----------------|
| Org member | List CC conversations (WA channel) | `CommunicationConversation` | E | `communication:read` |
| Org operator | Send reply / media | conversation / attachment | E | `communication:write` |
| Org operator | Execute quick action | conversation | E | `communication:write` |
| Org admin | View WA readiness KPIs | `OrgWhatsAppConfig` | E | `communication:read` |
| Org admin | Update automation flags | `OrgWhatsAppConfig` | E | `communication:manage` |
| Org admin | Connect / disconnect WA | credentials + Meta IDs | E | `data-authorization:manage` |
| Org admin | CRUD template drafts | `WhatsAppTemplate` | E | `communication:manage` |
| System worker | Dispatch template / reminder | `WhatsAppMessage` | E | service identity + org scope |
| Public Meta | POST webhook | `WhatsAppWebhookEvent` | — | HMAC + central gateway (**OD-WBI-006**) — no user RBAC |
| Master admin | View integration health | platform aggregate | M | Master session |
| Master admin | Toggle simulate / kill switch | platform / org rollout | M | Master + audit |

**Webhook:** Never authorize via `organizationId` query from caller — resolve tenant only from verified Meta identity (**OD-WBI-001**, **OD-WBI-006**).

## 6. Enforcement points (P1 implementation map)

| Layer | Enforce entitlement | Enforce RBAC |
|-------|---------------------|--------------|
| `WhatsAppController` user routes | Yes | Yes (existing) |
| `CommunicationController` WA reply/send | Yes | Yes |
| `whatsapp-webhook.controller` | N/A (signature) | N/A |
| Background workers / BullMQ | Yes | Service principal per org |
| Workflow actions `channel.whatsapp.send` | Yes | Workflow rollout + IAM |
| FE route guards | Yes (UX hide) | Yes |

## 7. Audit & compliance

- Connect/disconnect, credential rotation, template submit: IAM audit outbox pattern per `architecture/IAM_TRANSACTIONAL_AUDIT_OUTBOX_2026-07-21.md`.
- Entitlement denials: structured error codes for i18n (9 locales) — no silent empty lists that look like “no messages”.

## 8. Explicit non-goals

- Defining new permission module `whatsapp.*` duplicating `communication.*`
- Billing meter logic inside WBI (Billing authority owns usage events)
- Using entitlement resolver as **only** documentation without runtime guard

## 9. Traceability

| Item | Reference |
|------|-----------|
| Owner decision | OD-WBI-002 |
| Findings | WBI-P0-006, 022, 023, 035 |
| Capability | CAP-13, CAP-14 |
| Entitlement code | `backend/src/modules/billing/resolvers/entitlement-resolver.service.ts` |
| Controller | `backend/src/modules/whatsapp/whatsapp.controller.ts` |
| Security specs | `backend/src/shared/auth/iam-endpoint-enforcement-triage.security.spec.ts` |