# WBI — Implementation phase register (P3–P13 + RELEASE)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Phase** | P2 — planning authority only |
| **Branch** | `cursor/wbi-p2-master-implementation-plan-9201` |
| **Predecessor** | WBI-P1-MERGED @ `341b053c8ec77ab6d17670ae48417f37f9b80ea1` ([#2642](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2642)) |
| **Owner decisions** | **OD-WBI-001 … OD-WBI-007** — [`../decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **P1 contracts** | [`../p1/TARGET_ARCHITECTURE.md`](../p1/TARGET_ARCHITECTURE.md) + `p1/*_CONTRACT.md` |
| **Implementation** | **NOT AUTHORIZED** by this register |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Production deploy** | **NOT AUTHORIZED** (RELEASE is a separate Owner operation per DSRG) |

## 0. Register conventions

| Column | Meaning |
|--------|---------|
| **Write paths** | Paths a phase **may** mutate when Owner-admitted; empty means docs-only phase |
| **Forbidden** | Hard deny even if code would compile |
| **Flags** | Feature / env flags introduced or consumed (see [`../p1/OPEN_PARAMETERS_REGISTER.md`](../p1/OPEN_PARAMETERS_REGISTER.md)) |
| **Tests** | Minimum acceptance suites (detail in [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md)) |
| **Review** | Mandatory review class before merge |
| **CI** | Required checks on exact PR HEAD |
| **Exit criteria** | Objective gates; do not conflate **MERGED** with **PRODUCTION_VERIFIED** |

**Security-before-exposure rule (binding):** No phase may point production Meta webhook subscriptions, enable unauthenticated ingress changes on the public edge, or widen outbound send authority until **WBI-P3** and **WBI-P4** exit criteria are satisfied on `main`.

---

## WBI-P3 — Security baseline, secrets, and pre-exposure hardening

| Field | Value |
|-------|-------|
| **ID** | `WBI-P3` |
| **Objective** | Close P0 secret/env gaps; implement kill-switch and audit hooks; refactor **internal** modules without new public Meta-facing behavior or subscription changes. |
| **Scope** | Encrypt or externalize verify tokens; document operator env contract; redaction in logs; extend audit coverage design; platform simulate semantics clarity; no Graph send path changes. |
| **Predecessors** | **WBI-P2** Owner Plan Admission (separate operation); WBI-P1-MERGED on `main` |
| **OD consumed** | OD-WBI-003 (secret custody **preparation**); OD-WBI-006 (gateway **design alignment** only — no live gateway URL) |
| **Write paths** | `backend/src/modules/whatsapp/**` (non-controller webhook surface), `backend/.env.example`, `architecture/whatsapp/**`, optional `backend/src/modules/communication/adapters/whatsapp/**` (logging/redaction only) |
| **Prisma migrations planned** | Optional: column encryption metadata / secret reference columns **behind** migration PR reviewed with security — **no** multi-number tables yet |
| **Forbidden** | Meta Business Manager webhook URL changes; new public routes; disabling HMAC; plaintext tokens in new code; production deploy; BSP contracts; `AUTHORITY_ACTIVE` promotion |
| **Flags** | Document `WHATSAPP_GLOBAL_SIMULATE`, org workflow `killSwitchWhatsapp` behavior matrix |
| **Tests** | Secret/config characterization; audit call assertions; existing `whatsapp-webhook.http-security.integration.spec.ts` must stay green |
| **Review** | Security-focused independent review **PASS** |
| **CI** | Standard monolith CI; mocked Meta only |
| **Exit criteria** | (1) No new public attack surface vs P1 baseline. (2) Env contract merged. (3) Kill-switch matrix documented in module authority. (4) P0-002/020 findings have **implemented** remediation or flagged migration with rollback. |

---

## WBI-P4 — Central webhook gateway and fail-closed tenant routing

| Field | Value |
|-------|-------|
| **ID** | `WBI-P4` |
| **Objective** | Deliver OD-WBI-006 central gateway: Meta-standard verify, HMAC, durable accept-before-ACK, quarantine unknown identities, globally unique active `phone_number_id` routing. |
| **Scope** | Gateway controller/service split; idempotency keys; quarantine store; remediate legacy `phone_number_id` query verify dependency (P0-003). |
| **Predecessors** | **WBI-P3** merged |
| **OD consumed** | **OD-WBI-006** (primary); OD-WBI-001 (routing invariants); OD-WBI-007 (durable intake, not full outbound) |
| **Write paths** | `backend/src/modules/whatsapp/**` (gateway, webhook, event persistence), `backend/prisma/schema.prisma` + migrations (unique partial index on active phone identities; quarantine tables per logical model), `architecture/whatsapp/**` |
| **Prisma migrations planned** | `OrgWhatsAppConfig` uniqueness / active phone identity constraints; `WhatsAppWebhookEvent` idempotency; quarantine entity |
| **Forbidden** | Per-org verify URLs as sole production path (OD-006); `findFirst` ambiguous routing; cross-tenant fallback; production Meta URL cutover without staged verify matrix |
| **Flags** | `WBI_WEBHOOK_GATEWAY_V1` (default **off** until soak); `WBI_LEGACY_WEBHOOK_VERIFY` deprecation window |
| **Tests** | Verify challenge matrix without `phone_number_id` query (P0-027); signature failure; duplicate `externalEventId`; quarantine unknown ID; multi-org routing integration |
| **Review** | Security + tenancy review **PASS** |
| **CI** | Mocked Meta **required** on `whatsapp/` touches |
| **Exit criteria** | (1) All OD-006 acceptance scenarios in [`../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) §6 pass in CI. (2) DB constraint prevents duplicate active `phone_number_id`. (3) Dual-verify window documented if used. |

---

## WBI-P5 — Entitlement, IAM, and commercial access gates

| Field | Value |
|-------|-------|
| **ID** | `WBI-P5` |
| **Objective** | Enforce OD-WBI-002 `addon.whatsapp` and RBAC on all WhatsApp and CC-touching WhatsApp paths (HTTP, workers, scheduled jobs) without blocking unrelated CC channels. |
| **Scope** | Guards on controllers/services; worker entitlement checks; harmonize reminder route permissions (P0-023); connect vs inbox permission UX signals (P0-022). |
| **Predecessors** | **WBI-P3** merged; **WBI-P4** merged recommended before **production** send enablement |
| **OD consumed** | **OD-WBI-002** |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/src/modules/communication/**` (WhatsApp adapter entrypoints only), `backend/src/modules/billing/resolvers/**` (read-only consumption — **no** catalog mutation), `frontend/src/rental/components/communication-center/**` (permission-gated UI only) |
| **Prisma migrations planned** | None required for guard-only phase |
| **Forbidden** | Duplicate entitlement resolver; blocking email/SMS when WA disabled; client-only gating; Billing catalog/pricebook writes |
| **Flags** | `addon.whatsapp` (Billing); optional `WBI_ENTITLEMENT_STRICT_MODE` soak |
| **Tests** | Negative send/config tests with mocked resolver; CC channel independence test; permission matrix table-driven |
| **Review** | Billing + IAM cross-workstream acknowledgment (see CC foreign gates) |
| **CI** | Contract tests with Billing port mock |
| **Exit criteria** | (1) P0-006 closed in repo. (2) Worker paths fail-closed without addon. (3) Suspension behavior documented per [`../p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md). |

---

## WBI-P6 — Resilient async messaging (outbound + inbound processing)

| Field | Value |
|-------|-------|
| **ID** | `WBI-P6` |
| **Objective** | Implement OD-WBI-007: outbox, BullMQ workers, idempotent inbound processing, retries, DLQ, operator replay APIs, dispatch reconcile / uncertain state handling. |
| **Scope** | Queues `webhook.process`, `outbound.dispatch`, `outbound.reconcile`; migrate sync Graph calls behind worker flag; meter emission hooks (design per billing contract). |
| **Predecessors** | **WBI-P4**, **WBI-P5** merged |
| **OD consumed** | **OD-WBI-007**; OD-WBI-002 (worker entitlement); OD-WBI-006 (post-gateway processing) |
| **Write paths** | `backend/src/modules/whatsapp/**`, shared queue config under `backend/src/**` (existing BullMQ patterns only), `backend/prisma/schema.prisma` + migrations (outbox, dispatch state, DLQ metadata) |
| **Prisma migrations planned** | Outbound message state extensions; transactional outbox table(s); webhook processing lease fields |
| **Forbidden** | Blind resend on uncertain acceptance; SENT without `providerMessageId` or `DISPATCH_UNCERTAIN`; new paid infra (Redis/PG already authorized); sync-only regression without flag rollback |
| **Flags** | `WBI_ASYNC_DISPATCH_V1`, `WBI_ASYNC_WEBHOOK_PROCESS_V1` (per-org soak) |
| **Tests** | Worker unit/integration; uncertain → reconcile; DLQ replay RBAC; duplicate webhook; multi-replica claim tests |
| **Review** | Reliability + security review **PASS** |
| **CI** | Postgres integration specs for dispatch; Redis test container if repo convention requires |
| **Exit criteria** | (1) OD-007 acceptance scenarios pass. (2) P0-001, 005, 013, 015, 016 findings addressed. (3) Operator replay behind `communication.admin` + audit. |

---

## WBI-P7 — Multi-number / multi-WABA tenancy

| Field | Value |
|-------|-------|
| **ID** | `WBI-P7` |
| **Objective** | Implement OD-WBI-001 B+: child phone/WABA entities, migration from single `OrgWhatsAppConfig`, deterministic conversation binding, ownership transfer/offboarding flows. |
| **Scope** | Schema + services; routing tables for gateway; CC filter by number/account (API fields). |
| **Predecessors** | **WBI-P4**, **WBI-P6** merged |
| **OD consumed** | **OD-WBI-001** |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/prisma/schema.prisma` + migrations, `frontend/src/rental/components/whatsapp/**` (number list UX), limited CC filter UI in `frontend/src/rental/components/communication-center/**` |
| **Prisma migrations planned** | `OrgWhatsAppPhoneNumber` (illustrative) + account parent; data backfill from legacy config; conversation `phoneNumberId` FK enforcement |
| **Forbidden** | Shared cross-tenant number pool; ambiguous active ownership; UI multi-number before schema gate |
| **Flags** | `WBI_MULTI_NUMBER_V1`; read shim for legacy single config until sunset |
| **Tests** | Migration integration on fixture data; routing unit tests; negative cross-tenant; no `findFirst` without org scope |
| **Review** | Tenancy + data migration review **PASS** |
| **CI** | Migration apply on clean + seeded DB in CI job (if available) |
| **Exit criteria** | (1) CAP-05/11/20/21 scenarios pass. (2) Legacy shim documented with removal phase (**WBI-P10**). (3) BILL-04 unblocked for metering design only. |

---

## WBI-P8 — Embedded Signup and credential lifecycle

| Field | Value |
|-------|-------|
| **ID** | `WBI-P8` |
| **Objective** | OD-WBI-003 A+B: Embedded Signup/OAuth flows, per-org token custody, rotation, disconnect, webhook subscription against **central gateway** URL, coexistence status surfacing. |
| **Scope** | Connect APIs; Master/Org admin connect surfaces; Meta app versioning policy; Tech Provider **readiness** hooks (no mandatory credit line). |
| **Predecessors** | **WBI-P4**, **WBI-P7** (multi-number custody), **WBI-P5** |
| **OD consumed** | **OD-WBI-003**; OD-WBI-001 (per-number credentials); OD-WBI-006 (subscription target URL) |
| **Write paths** | `backend/src/modules/whatsapp/**`, `frontend/src/rental/components/whatsapp/**` (wizard, settings), `frontend/src/master/**` (integration health read-only aggregates per UX contract) |
| **Prisma migrations planned** | OAuth state, token reference columns, subscription metadata per number |
| **Forbidden** | BSP as default; Meta MCP in production runtime; global per-org env override as tenancy model; App Review / credit line **mutation** without Owner task |
| **Flags** | `WBI_EMBEDDED_SIGNUP_V1`; `WBI_GLOBAL_CREDENTIAL_FALLBACK` **disallowed** in target |
| **Tests** | OAuth state machine unit; mocked Graph token exchange; connect permission tests; **G-META-01** gated live job (optional CI secret) |
| **Review** | Security + provider hygiene review **PASS** |
| **CI** | Mocked default; live gate manual/nightly only |
| **Exit criteria** | (1) Subscription registers gateway URL only. (2) P0-007/012 addressed in repo. (3) Coexistence status API for UI strip. |

---

## WBI-P9 — Templates, media, and interactive messages

| Field | Value |
|-------|-------|
| **ID** | `WBI-P9` |
| **Objective** | Meta depth: template Graph sync, media upload/download, interactive inbound parse + outbound send; align with [`../p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md`](../p1/TEMPLATES_MEDIA_FLOWS_CONTRACT.md). |
| **Scope** | `whatsapp-template.service` evolution; attachment pipeline; provider capability guards. |
| **Predecessors** | **WBI-P6**, **WBI-P8** |
| **OD consumed** | **OD-WBI-003** (depth); OD-WBI-007 (async send for media) |
| **Write paths** | `backend/src/modules/whatsapp/**`, `frontend/src/rental/components/whatsapp/WhatsAppTemplateManager.tsx` and related, CC bubble attachment hooks in `frontend/src/rental/components/communication-center/**` |
| **Prisma migrations planned** | Template sync metadata; media asset references if not solely provider-side |
| **Forbidden** | Marketing blast outside template/policy rules; synchronous large media in HTTP request thread |
| **Flags** | `WBI_TEMPLATE_GRAPH_SYNC_V1`; template send require entitlement + policy |
| **Tests** | Template parse/send mocks; media fixtures (CAP-29–31); rate-limit classification |
| **Review** | Provider contract review |
| **CI** | Extended webhook fixture suite |
| **Exit criteria** | (1) Traceability rows for CAP-27/28/29/30/31 **IMPLEMENTED** in matrix. (2) **G-META-02** evidence when template sync enabled. |

---

## WBI-P10 — Communication Center projection and legacy HTTP sunset

| Field | Value |
|-------|-------|
| **ID** | `WBI-P10` |
| **Objective** | OD-WBI-005 B→A: CC canonical inbox; WBI projection consumer; reconciliation; deprecate `WhatsAppLegacyHttpCompatibilityService` operational paths; no indefinite dual-write. |
| **Scope** | Internal ports/events; projection flag default policy; backfill/reconcile jobs; CC adapter coordination. |
| **Predecessors** | **WBI-P6**, **WBI-P7**; **FOREIGN:** CC-01 producer **VERIFIED** |
| **OD consumed** | **OD-WBI-005**; OD-WBI-007 (reconcile delivery state) |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/src/modules/communication/**` (coordinated), `frontend/src/rental/components/communication-center/**`, `frontend/src/rental/components/whatsapp/**` (settings/channels only — no second inbox) |
| **Prisma migrations planned** | Canonical conversation ID mapping; projection cursor/offset tables |
| **Forbidden** | Competing inbox UI; uncontrolled dual-write; CC re-implementing Meta webhooks |
| **Flags** | `WBI_CC_PROJECTION_V1` (PARAM-007); staged default-on per OD-005 |
| **Tests** | Reconciliation integration; projection flag; legacy HTTP deprecation warnings |
| **Review** | **CC authority** co-sign on API contract |
| **CI** | Cross-module integration with communication mocks |
| **Exit criteria** | (1) CC-01 gate green. (2) P0-026 nav/i18n repoint per UX contract. (3) Legacy sunset timeline in authority ledger. |

---

## WBI-P11 — Automation hygiene and future-AI boundary

| Field | Value |
|-------|-------|
| **ID** | `WBI-P11` |
| **Objective** | OD-WBI-004: default automation OFF; decouple `WhatsAppAi*` from CC quick actions; `WhatsAppDomainReadService` port; optional schema rename `aiMode` → `automatedReplyMode`; NOOP AI consumer ports. |
| **Scope** | Refactor imports; policy layer; workflow hook readiness without Mistral. |
| **Predecessors** | **WBI-P10** merged (preferred); **WBI-P6** minimum; **FOREIGN:** CC-02 coordination |
| **OD consumed** | **OD-WBI-004** |
| **Write paths** | `backend/src/modules/whatsapp/**`, `backend/src/modules/communication/**` (executor decoupling), `backend/src/modules/bookings/whatsapp-booking-operational-read/**` (port alignment only) |
| **Prisma migrations planned** | Optional enum/column rename migration (single PR) |
| **Forbidden** | Removing deterministic automation value; LLM SDK in WBI module graph; auto-send when OFF |
| **Flags** | `WBI_AUTOMATION_DEFAULT_OFF` enforced for new orgs; per-org automation mode enum |
| **Tests** | Import graph scan (no `ChatService`); OFF webhook does not auto-send; quick action without `WhatsAppAi*` |
| **Review** | AI platform read-only acknowledgment |
| **CI** | Structural + behavioral tests |
| **Exit criteria** | (1) P0-025/026 automation classification done. (2) CAP-23/24/25/42 satisfied in repo scope. |

---

## WBI-P12 — Operator, admin UX, and nine-locale i18n

| Field | Value |
|-------|-------|
| **ID** | `WBI-P12` |
| **Objective** | FEUX-aligned surfaces: quarantine ops console (CAP-49), uncertain dispatch reconcile UI (CAP-50), readiness strips, Master Admin integration health; **9-locale** key coverage for new/changed copy. |
| **Scope** | Rental CC + whatsapp components; remove orphaned inbox keys; master integrations drilldown. |
| **Predecessors** | **WBI-P4** (quarantine API), **WBI-P6** (reconcile API), **WBI-P8** (connect UX) — may ship incrementally behind APIs |
| **OD consumed** | OD-WBI-006 (quarantine UX); OD-WBI-007 (reconcile UX); OD-WBI-005 (single inbox); OD-WBI-004 (automation controls copy) |
| **Write paths** | `frontend/src/rental/components/whatsapp/**`, `frontend/src/rental/components/communication-center/**`, `frontend/src/master/**` (integrations surfaces), `frontend/src/i18n/**` (9 locales) |
| **Prisma migrations planned** | None |
| **Forbidden** | Second inbox route; hardcoded user-visible strings; German/English-only features; Figma-unconditional overrides violating FEUX governance |
| **Flags** | UI feature flags mirroring backend soak flags |
| **Tests** | `npm run i18n:check`; component tests; a11y on modals; Playwright CC flows (if repo convention) |
| **Review** | FEUX spot-check against product `AGENT_CONTRACT` |
| **CI** | `i18n:check` mandatory on FE copy changes |
| **Exit criteria** | (1) WBI-TGT-051/052 surfaces shipped or explicitly deferred with Owner note. (2) All new keys in 9 locales. (3) P0-026 closed. |

---

## WBI-P13 — Repository certification, compliance engineering, and production-readiness evidence

| Field | Value |
|-------|-------|
| **ID** | `WBI-P13` |
| **Objective** | Close traceability loop: retention/erasure **engineering** (where Owner params set), VPS read-only baseline audit artifact, full CAP/P0 scenario matrix, module authority promotion **evidence** — **not** production cutover. |
| **Scope** | Compliance jobs behind flags; `evidence/PRODUCTION_BASELINE.md`; certification report; registry validator clean. |
| **Predecessors** | **WBI-P3 … WBI-P12** feature-complete per [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md) |
| **OD consumed** | All OD-WBI-001–007 verification closure |
| **Write paths** | `architecture/whatsapp/**`, `backend/src/modules/whatsapp/**` (purge jobs), tests only elsewhere unless gap fix scoped |
| **Prisma migrations planned** | Retention indexes; purge job bookkeeping |
| **Forbidden** | Claiming ISO certification, legal sign-off, or PRODUCTION_VERIFIED without Owner deploy record; `AUTHORITY_ACTIVE` without production audit gate |
| **Flags** | Retention job enablement **off** until Owner param WBI-PARAM-002 locked |
| **Tests** | Full mocked CI matrix; optional erasure workflow tests (PROPOSED); VPS read-only script outputs archived |
| **Review** | Independent certification review **PASS** |
| **CI** | Terminal success on certification branch |
| **Exit criteria** | (1) [`../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) scenario IDs referenced in PR evidence. (2) `validate-module-registry.sh` PASS. (3) **CERTIFIED_REPOSITORY_SCOPE** attestation recorded — deploy still **DENIED**. |

---

## RELEASE — Owner production cutover operation

| Field | Value |
|-------|-------|
| **ID** | `WBI-RELEASE` |
| **Objective** | Owner-authorized production deploy (DSRG), Meta webhook URL / subscription cutover (**G-META-03**), soak monitoring, **PRODUCTION_VERIFIED** attestation — distinct from any phase merge. |
| **Scope** | `cloud-agent-deploy.sh` / VPS runbook only when explicit Owner instruction; Meta Business Manager changes; flag default-on policy per cutover checklist in [`../p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §12. |
| **Predecessors** | **WBI-P13** certified; CI gate on requested SHA; CC/Billing foreign gates satisfied for enabled features |
| **OD consumed** | Operational closure of 001–007 in production evidence |
| **Write paths** | **Production VPS/runtime** — not a repository phase; documentation append-only in `architecture/whatsapp/evidence/` |
| **Prisma migrations planned** | Applied via standard deploy pipeline only |
| **Forbidden** | Agent-initiated deploy without `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1`; bypass CI gate; autonomous merge of release attestation PR without Owner |
| **Flags** | Production flag policy recorded in runbook snapshot |
| **Tests** | Public health check; staged webhook challenge live; entitlement spot-check; DLQ monitor |
| **Review** | Owner deploy acknowledgment + operator attestation |
| **CI** | Mandatory **CI gate (all critical jobs)** success on `REQUESTED_DEPLOY_SHA` |
| **Exit criteria** | (1) Deploy script exit 0 + health URL pass. (2) Ledger append **DEPLOYED** row with SHA. (3) Separate step for **AUTHORITY_ACTIVE** if production audit complete. |

---

## Summary table

| Phase | Primary OD | Exposed runtime? | Critical dependency |
|-------|------------|------------------|---------------------|
| P3 | 003, 006-prep | **No** | P2 admission |
| P4 | 006 | **Yes** (ingress) | P3 |
| P5 | 002 | Indirect | P3, P4 for prod sends |
| P6 | 007 | Workers | P4, P5 |
| P7 | 001 | API | P4, P6 |
| P8 | 003 | Connect OAuth | P4, P7 |
| P9 | 003 | Provider API | P6, P8 |
| P10 | 005 | CC integration | P6, CC-01 |
| P11 | 004 | Policy | P6, CC-02 |
| P12 | UX cross | UI | APIs from P4–P8 |
| P13 | All | Jobs optional | P3–P12 |
| RELEASE | All | Production | P13 + Owner |

**Related P2 artifacts:** [`PHASE_DEPENDENCY_DAG.md`](PHASE_DEPENDENCY_DAG.md) · [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md) · [`AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md`](AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md)