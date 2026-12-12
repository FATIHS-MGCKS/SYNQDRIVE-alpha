# WBI — Per-phase acceptance contracts (P3–P13)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Implementation** | **NOT AUTHORIZED** |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Full test strategy** | [`../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) |
| **Lifecycle** | **MERGED** ≠ **PRODUCTION_VERIFIED** — see root [`AGENTS.md`](../../../AGENTS.md) |

Each phase closes when **all** must-pass rows below are evidenced on exact PR HEAD CI (unless marked Owner/manual).

---

## WBI-P3

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A3-1 | No new public Meta-facing routes or webhook URL contract changes | Diff review + security checklist |
| A3-2 | Verify token / app secret storage path meets [`../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md`](../p1/SECURITY_COMPLIANCE_ARCHITECTURE.md) T3 target | Unit or integration test + config audit |
| A3-3 | `backend/.env.example` documents WhatsApp operator env vars (P0-002) | Doc diff |
| A3-4 | Kill-switch matrix documented (global simulate, org workflow, entitlement off) | Authority update |
| A3-5 | Existing webhook security specs green | CI log |
| A3-6 | Independent security review **PASS** | Review artifact link |

---

## WBI-P4

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A4-1 | Meta verify GET succeeds **without** `phone_number_id` query (P0-027) | Integration test |
| A4-2 | Invalid HMAC → reject; valid → durable row before 200 ACK | Integration test |
| A4-3 | Unknown `phone_number_id` → quarantine; no tenant attach (OD-006) | Integration test |
| A4-4 | Duplicate `externalEventId` idempotent | Integration test |
| A4-5 | DB unique partial index on active phone identity (OD-001 routing) | Migration + negative test |
| A4-6 | Security + tenancy review **PASS** | Review artifact |

**Gate:** Required before staging/production Meta webhook subscription.

---

## WBI-P5

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A5-1 | `addon.whatsapp` false → block send, connect mutations, worker dispatch (OD-002) | Guard tests |
| A5-2 | Email/CC non-WA paths operate when WA disabled | Cross-channel test |
| A5-3 | Reminder route permissions harmonized or documented waiver (P0-023) | Test or authority note |
| A5-4 | Connect vs inbox permission distinct in API errors (P0-022) | Contract test |
| A5-5 | Billing port mock proves no duplicate resolver | Code review |

---

## WBI-P6

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A6-1 | Outbound Graph not called synchronously from HTTP handler when async flag on | Integration test |
| A6-2 | Uncertain dispatch → `DISPATCH_UNCERTAIN` + reconcile job (OD-007) | Worker test |
| A6-3 | No `SENT` without `providerMessageId` unless explicit uncertain state | State machine test |
| A6-4 | DLQ + operator replay RBAC (`communication.admin` + audit) | Integration test |
| A6-5 | Multi-replica safe dispatch claim | Concurrency test |
| A6-6 | Worker respects entitlement (inherits P5) | Worker guard test |

---

## WBI-P7

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A7-1 | Migration from single `OrgWhatsAppConfig` → default child number | Migration integration |
| A7-2 | Active `phone_number_id` never maps to two orgs | Routing negative tests |
| A7-3 | Conversations bind `phoneNumberId` deterministically | Integration test |
| A7-4 | Legacy read shim documented with removal in P10 | Authority ledger |
| A7-5 | CAP-05/11 acceptance scenarios pass | Traceability update |

---

## WBI-P8

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A8-1 | Embedded Signup / OAuth state machine tested (mocked Graph) | Unit/integration |
| A8-2 | Webhook subscription uses **central gateway** URL only (OD-006) | Config assertion |
| A8-3 | Disconnect / suspend fail-closed outbound | Integration test |
| A8-4 | Coexistence status surfaced to API consumed by readiness UI | API contract test |
| A8-5 | **G-META-01** live soak (optional) recorded when secrets available | Nightly/manual log |

---

## WBI-P9

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A9-1 | Template send/receive mocked; Graph sync hook behind flag | Unit tests |
| A9-2 | Media inbound fixtures (image/document/voice) parse per CAP-29–31 | Fixture tests |
| A9-3 | Large media not blocked on HTTP thread | Worker path test |
| A9-4 | Entitlement + policy gates on template send | Negative test |

---

## WBI-P10

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A10-1 | **CC-01** producer gate **VERIFIED** or Owner waiver in PR | Link to CC evidence |
| A10-2 | Projection reconciliation integration passes | Cross-module test |
| A10-3 | Legacy HTTP emits deprecation; no new operator features on legacy only | Characterization test |
| A10-4 | No second inbox route in FE (OD-005 / UX contract) | Route inventory + test |
| A10-5 | `WBI_CC_PROJECTION_V1` default policy matches OD-005 stage | Flag doc |

---

## WBI-P11

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A11-1 | `automatedReplyMode=OFF` → no auto-send from webhook path | Integration test |
| A11-2 | CC quick action executor does not require `WhatsAppAi*` imports | Import/static scan |
| A11-3 | `WhatsAppDomainReadService` (or equivalent port) used for booking reads | Unit test |
| A11-4 | NOOP `WhatsAppAiConsumerPort` registered; no LLM SDK in WBI graph | Scan + test |
| A11-5 | **CC-02** satisfied or coordinated same PR | Review sign-off |

---

## WBI-P12

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A12-1 | Quarantine operator API surfaced in UI (CAP-49 / WBI-TGT-051) | UI test or screenshot artifact |
| A12-2 | Uncertain dispatch reconcile console (CAP-50 / WBI-TGT-052) | UI test |
| A12-3 | `npm run i18n:check` PASS; new keys in **9** locales | CI |
| A12-4 | Orphan `whatsapp.nav.inbox` repointed or removed (P0-026) | i18n diff |
| A12-5 | FEUX contract read cited in PR governance block | PR body |

---

## WBI-P13

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| A13-1 | P0-001–036 and CAP-01–50 rows updated to **IMPLEMENTED** or explicit deferral | Traceability matrix |
| A13-2 | VPS read-only audit executed or blocker recorded per `MODULE_AUTHORITY_STANDARD.md` | `evidence/PRODUCTION_BASELINE.md` |
| A13-3 | Retention/erasure jobs behind flags; no false legal certification | Compliance note |
| A13-4 | `bash architecture/scripts/validate-module-registry.sh` PASS | CI/log |
| A13-5 | Independent certification review **PASS** | Evidence doc |
| A13-6 | Attestation: **CERTIFIED_REPOSITORY_SCOPE** only — deploy **not** claimed | Ledger row |

---

## RELEASE (WBI-RELEASE)

| # | Acceptance criterion | Evidence |
|---|---------------------|----------|
| AR-1 | Owner deploy authorization in task (`CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1`) | DSRG record |
| AR-2 | CI gate success on `REQUESTED_DEPLOY_SHA` | GitHub checks |
| AR-3 | Public health URL pass post-deploy | Deploy log |
| AR-4 | Live webhook challenge (**G-META-03**) | Operator attestation |
| AR-5 | Ledger **DEPLOYED** / soak row appended — not **AUTHORITY_ACTIVE** unless audit complete | `PROGRESS_LEDGER.md` |

---

## Cross-phase minimum (every implementation PR)

1. `ARCHITECTURE_GOVERNANCE` block per [`.cursor/rules/Architectur-Updates.mdc`](../../../.cursor/rules/Architectur-Updates.mdc)
2. Phase ID + OD coverage + findings touched
3. Registry review for **WhatsApp Business** module
4. Exact-head CI link at merge SHA
5. **No** autonomous merge unless separate Owner authorization exists (default **DENIED** for WBI-P2 plan)