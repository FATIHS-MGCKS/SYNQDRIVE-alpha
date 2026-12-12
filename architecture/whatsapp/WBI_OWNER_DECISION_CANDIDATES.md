# WBI — Owner Decision Candidates (historical P0)

| Field | Value |
|-------|-------|
| **Status** | **SUPERSEDED** — binding approvals in [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **Evidence** | [`evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md`](evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md) |
| **Approved** | **7 / 7** (2026-12-12) |

The text below is the **frozen P0 candidate package** (recommendations only). **Do not** treat Summary **PENDING** rows as current status.

---

## OD-WBI-001 — Multi-number and WABA tenancy model

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-001 |
| **Current implementation** | One `OrgWhatsAppConfig` per organization; optional `phoneNumberId` on conversations |
| **Problem** | Cannot represent multiple WhatsApp numbers / WABAs per tenant; webhook routing ambiguous if IDs collide |
| **Option A** | Single number per org (document invariant + enforce unique `phone_number_id` globally) |
| **Option B** | Multi-number: child table `OrgWhatsAppPhoneNumber` with FK to org; routing by unique Meta `phone_number_id` |
| **Option C** | Platform-shared number pool (SynqDrive-operated WABA) with logical tenant mapping |
| **A pros/cons** | Simplest; may not meet enterprise customers with brands/regions |
| **B pros/cons** | Flexible; requires UI, billing per number, migration |
| **C pros/cons** | Faster onboarding; high compliance/tenancy burden on platform |
| **Security/commercial** | C concentrates Meta billing and data risk on SynqDrive |
| **Cross-workstream** | Organizations, Billing meters, Communication inbox filters |
| **Recommended** | **B** for long-term product fit; **A** as interim with unique constraint hotfix |
| **Predecessors** | None |

---

## OD-WBI-002 — Enforce `addon.whatsapp` at runtime

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-002 |
| **Current implementation** | Catalog + entitlement resolver only; sends not gated |
| **Problem** | Commercial addon does not match technical access |
| **Option A** | Guard on all `communication` + `whatsapp` routes (`ProductLicenseGuard` / feature guard) |
| **Option B** | Soft gate: allow config read; block outbound send |
| **Option C** | Billing-only (invoice without technical gate) — **not recommended** |
| **Recommended** | **A** with B for read-only diagnostics during trial |
| **Cross-workstream** | Billing P7 traceability, Master Admin entitlements |
| **Predecessors** | Billing feature key stability |

---

## OD-WBI-003 — Direct Meta Cloud API vs partner/BSP onboarding

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-003 |
| **Current implementation** | Direct Graph in `MetaWhatsAppCloudProvider`; manual connect DTO |
| **Problem** | No Embedded Signup; high friction; unclear partner status |
| **Option A** | Continue direct Cloud API + build Embedded Signup v4 server flow |
| **Option B** | Become/sign Meta Tech Provider / use credit line + partner onboarding |
| **Option C** | Integrate official BSP (alternate provider interface) |
| **Recommended** | **A** short term; evaluate **B** if multi-tenant onboarding scale requires it |
| **Predecessors** | OD-WBI-001 (number model), legal review of Meta terms |
| **Security** | Token custody model differs per option |

---

## OD-WBI-004 — Default automation / “AI mode” policy

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-004 |
| **Current implementation** | `OrgWhatsAppConfig.aiMode` controls rule-based router; external LLM absent |
| **Problem** | Naming implies generative AI; auto-reply invoked even when OFF in some paths |
| **Option A** | Production default `OFF`; suggest-only via operator action |
| **Option B** | Default `SUGGEST_ONLY`; no auto-send without explicit Owner per org tier |
| **Option C** | Enable `AUTO_SIMPLE` for rental segment by default |
| **Recommended** | **A** aligned with Owner binding (channel works without any automation) |
| **Cross-workstream** | Future AI authority; Communication Center UX |
| **Predecessors** | AI decoupling refactor plan |

---

## OD-WBI-005 — Communication projection default

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-005 |
| **Current implementation** | `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED` default false |
| **Problem** | Unified inbox incomplete when projection off; legacy HTTP still used |
| **Option A** | Projection on by default when addon active |
| **Option B** | Keep opt-in until CC production gate passes |
| **Option C** | Dual-write indefinitely |
| **Recommended** | **B** until Communication production checklist signed; then **A** |
| **Predecessors** | Communication workstream production evidence |

---

## OD-WBI-006 — Webhook verify URL contract

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-006 |
| **Current implementation** | GET verify requires `phone_number_id` query param |
| **Problem** | May break standard Meta webhook registration |
| **Option A** | Single global verify token endpoint (no per-org query) + map subscriptions in Meta app |
| **Option B** | Per-org callback URLs with embedded org slug (signed) |
| **Option C** | Keep current + document custom Meta dashboard setup |
| **Recommended** | **A** or **B** — **not C** for production |
| **Predecessors** | OD-WBI-001 |

---

## OD-WBI-007 — Async delivery & webhook replay

| Field | Content |
|-------|---------|
| **Decision ID** | OD-WBI-007 |
| **Current implementation** | Sync send; failed webhooks rely on Meta redelivery |
| **Problem** | Scale and recovery weaker than voice webhook pipeline |
| **Option A** | BullMQ queue for outbound send + inbound reprocessing |
| **Option B** | Operator-only replay API for `WhatsAppWebhookEvent` backlog |
| **Option C** | Status quo |
| **Recommended** | **A** for outbound; **B** as minimum for operations |
| **Predecessors** | OD-WBI-003 ops readiness |

---

## Summary table

| ID | Title | Recommended | Pending |
|----|-------|-------------|---------|
| OD-WBI-001 | Multi-number / WABA model | B (A interim) | YES |
| OD-WBI-002 | `addon.whatsapp` enforcement | A | YES |
| OD-WBI-003 | Meta direct vs partner/BSP | A → evaluate B | YES |
| OD-WBI-004 | Default automation policy | A (`OFF`) | YES |
| OD-WBI-005 | CC projection default | B then A | YES |
| OD-WBI-006 | Webhook verify contract | A/B | YES |
| OD-WBI-007 | Async + replay | A + B | YES |

**Total Owner decision candidates (historical):** **7** — were **PENDING** at P0 audit seal; **superseded** by Owner approval 2026-12-12.