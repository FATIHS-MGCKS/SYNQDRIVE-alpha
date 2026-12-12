# WBI P1 — Embedded Signup & Credential Lifecycle Contract

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Owner decision** | **OD-WBI-003** — Direct Meta Cloud API + Tech Provider readiness (**A+B**, **APPROVED**) |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **Provider target** | Meta WhatsApp Business Platform (Cloud API / Graph API) — no mandatory BSP |

## 1. Purpose

Define target lifecycle for org-owned WhatsApp credentials: OAuth / Embedded Signup onboarding, secure storage, rotation, disconnect, and platform-level Meta app secrets — replacing P0 manual env injection.

**P0 findings:** **WBI-P0-007**, **WBI-P0-002**, **WBI-P0-012**, **WBI-P0-019**, **WBI-P0-020**, **WBI-P0-021**.

## 2. Current state (repo-verified, interim)

| Concern | Implementation | Gap |
|---------|----------------|-----|
| Connect API | `POST .../whatsapp/connect` — manual IDs (`ConnectWhatsAppDto`: `phoneNumber`, `phoneNumberId`, `wabaId`) | No OAuth code exchange |
| Long-lived access token | Env `WHATSAPP_TOKEN_<ORG_ID>` or global `WHATSAPP_CLOUD_ACCESS_TOKEN` when `accessTokenConfigured` | Not in DB; ops burden (**P0-019**) |
| App secret (HMAC) | Env `WHATSAPP_APP_SECRET_<ORG_ID>` or `whatsapp.cloudAppSecret` when `appSecretConfigured` | Same |
| Webhook verify token | `OrgWhatsAppConfig.webhookVerifyToken` in Postgres | **Plaintext** (**P0-020**) |
| Resolver | `WhatsAppProviderService.resolveRuntimeConfig()` | Merges org flags + env |
| Disconnect | `whatsapp.service.disconnect()` clears connection fields | Token env vars **not** automatically purged |
| Provider enum | `WhatsAppProviderStatus` vs `isConnected` / `CONFIGURED` mismatch (**P0-021**, **P0-033**) |

**Code anchors:**

- `backend/src/modules/whatsapp/dto/connect-whatsapp.dto.ts`
- `backend/src/modules/whatsapp/providers/whatsapp-provider.service.ts`
- `backend/src/config/whatsapp.config.ts`
- `backend/src/modules/whatsapp/whatsapp.service.ts` (`connect`, `disconnect`, `updateConfig`)

## 3. Target credential model (OD-WBI-001 + OD-WBI-003)

### 3.1 Identity layers

| Layer | Custodian | Stores |
|-------|-----------|--------|
| **Platform Meta app** | Master Admin / platform ops | App ID, app secret (KMS), global webhook verify secret, Tech Provider IDs |
| **Tenant WABA + phone numbers** | Organization (via Embedded Signup) | `wabaId`, `phoneNumberId`, display phone, business verification state |
| **Tenant access tokens** | WBI secrets store | Short-/long-lived user tokens from OAuth; **never** logged |

Future schema direction (not implemented): child table per **OD-WBI-001 B+** (multi-number), replacing strict 1:1 `organizationId @unique` on `OrgWhatsAppConfig` (**WBI-P0-008**).

### 3.2 Embedded Signup (target flow)

High-level OAuth flow (Meta Embedded Signup / Business Login):

1. Org admin with `data-authorization:manage` starts connect in CC Channels UI.
2. Backend issues signed state nonce (org-bound, TTL).
3. Browser completes Meta embedded UI → redirect with `code`.
4. WBI exchanges code server-side for tokens; persists encrypted refresh/long-lived token reference.
5. WBI registers webhook subscription against **central gateway** URL (**OD-WBI-006**) — not per-tenant slug paths.
6. WBI probes Graph (`phone_number_id`, WABA) and marks `providerStatus` consistently.

**Out of scope for P1 doc implementation:** App Review, Advanced Access, credit line / Tech Provider billing (**OD-WBI-003** readiness only).

### 3.3 Connect / disconnect IAM

| Action | Permission (P0) | P1 target |
|--------|-----------------|----------|
| Connect / disconnect | `data-authorization:manage` | Unchanged — high sensitivity |
| Readiness / config read | `communication:read` | Unchanged |
| Template / send ops | `communication:write` | Plus **addon.whatsapp** gate (**OD-WBI-002**) |

**Finding WBI-P0-022:** split is intentional least-privilege; UX should surface missing permission vs missing credential distinctly.

## 4. Storage & encryption (target)

| Secret | P0 | P1 target |
|--------|-----|-----------|
| Access token | Env var | Encrypted at rest (KMS or app-level envelope); versioned `credentialVersion` |
| App secret | Env / platform config | Platform secret in KMS; per-org only if Meta model requires |
| Webhook verify token | DB plaintext | Hashed or KMS blob; rotatable |
| OAuth refresh token | N/A | Encrypted; rotation on reconnect |

**Compliance alignment:** [`architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](../../compliance/ENGINEERING_COMPLIANCE_STANDARD.md) — treat tokens as confidential processing; audit connect/disconnect actors.

## 5. Rotation

| Event | Behavior |
|-------|----------|
| Scheduled token rotation (Meta long-lived) | Background job re-exchanges; atomic swap; failed rotation → `providerStatus=ERROR`, block outbound, alert ops |
| App secret rotation (platform) | Dual-read window; webhook HMAC accepts previous secret N hours |
| Webhook verify token rotation | Meta console + DB update; central gateway serves new challenge |
| Compromise response | Master kill switch + org disconnect; invalidate all org tokens; force Embedded Signup redo |

Rotation jobs **must** be idempotent and audited (actor, org, credential id, outcome).

## 6. Disconnect & offboarding

`disconnect(orgId)` target semantics:

1. Revoke token at Meta where API supports it.
2. Delete or tombstone encrypted credentials (retention policy for audit metadata only).
3. Clear `phoneNumberId` / active routing maps (**OD-WBI-006** quiesce routing).
4. Set `isConnected=false`, `isActive=false`, consistent `providerStatus`.
5. Define inbound webhook handling while suspended (**OD-WBI-002**): queue + no outbound auto-reply unless compliance template.

**Entitlement lapse:** subscription end removes `addon.whatsapp` but credentials may remain encrypted for reactivation — product policy to be co-signed with Billing.

## 7. Environment contract (target)

Document in `backend/.env.example` (gap **P0-002**):

| Variable | Scope |
|----------|--------|
| `WHATSAPP_CLOUD_APP_ID` | Platform |
| `WHATSAPP_CLOUD_APP_SECRET` | Platform (KMS ref in prod) |
| `WHATSAPP_CLOUD_ACCESS_TOKEN` | **Deprecated** for tenant-owned model except break-glass platform sandbox |
| `WHATSAPP_TOKEN_<ORG_ID>` | **Deprecated** after Embedded Signup |
| `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED` | CC integration (see migration contract) |

Per-org env overrides **must not** be the long-term tenancy model (**OD-WBI-003**).

## 8. Tech Provider readiness (non-binding checklist)

Owner-approved **readiness** items for later phase:

- Business verification and display name policy per org.
- Credit line / billing arrangement with Meta (separate Owner approval before spend).
- Business App Coexistence where customer uses WhatsApp Business app alongside API.

## 9. Traceability

| Item | Reference |
|------|-----------|
| Owner decisions | OD-WBI-003, OD-WBI-001 (multi-number custody), OD-WBI-006 (webhook) |
| Findings | WBI-P0-007, 002, 012, 019, 020, 021 |
| Capabilities | CAP-01, CAP-06, CAP-07, CAP-27, CAP-28, CAP-47, CAP-48 |
| Meta research | [`../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md`](../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md) |