# WBI P2 — Verification and regression matrix

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Phase** | P2 — plan (documentation only) |
| **Extends** | [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) |
| **Implementation** | **NOT AUTHORIZED** |
| **Lifecycle vocabulary** | Per `AGENTS.md` — `MERGED` ≠ `PRODUCTION_VERIFIED` |

## 1. Purpose

Single matrix mapping **implementation phases** → **verification layers** (mock CI, Meta test app, production soak) so P2 PRs cannot claim completion without the named evidence row.

## 2. Verification layers

| Layer | Code | Infrastructure | Cost | When required |
|-------|------|----------------|------|---------------|
| **Mock (CI default)** | Jest + HTTP fixtures; no Meta network | Postgres integration job (repo CI) | EUR 0 | Every PR touching `backend/src/modules/whatsapp/**` or CC WA adapters |
| **Meta test** | Live Graph + test WABA; gated workflow | Secrets: test app ID, token, phone_number_id | EUR 0 at Meta dev tier; rate limits apply | Phase 7 ES depth; pre-production cert rows |
| **Production soak** | Read-only VPS audit + sampled live traffic | Owner deploy + Business Manager prod app | EUR 0 additional platform cost; message fees per Meta | `PRODUCTION_VERIFIED` claims only |

## 3. Phase × layer matrix

| P2 implementation phase | Mock CI (required scenarios) | Meta test (minimum) | Prod soak (minimum) |
|---------------------------|------------------------------|---------------------|---------------------|
| **WBI-P4 Security gateway entitlement** (P1 phase 1) | V-1xx webhook security; V-104 no `phone_number_id` on GET verify; V-105 duplicate-ID quarantine; V-106 HMAC negative | G-META-03 verify challenge on **test** callback URL once | Webhook error rate + quarantine depth 24h after cutover |
| **WBI-P4 (entitlement)** (phase 2) | V-201 addon inactive blocks send; V-202 suspend mode table | Not required | Spot-check MA org without addon |
| **WBI-P5 Resilient dispatch** (phase 3) | V-301 outbox enqueue; V-302 uncertain → reconcile; V-303 no duplicate send on retry | One template send + status webhook on test number | DLQ depth monitor |
| **WBI-P3 Multi-number / migration** (phase 4) | V-401 migration idempotency; V-402 routing by registry; V-403 **no findFirst ambiguity** (P0-004) | Register second test number (if ES not ready) | Compare E1 export post-migration |
| **WBI-P7 CC cutover** (phase 5) | V-501 projection flag off/on; V-502 reconciliation integration | Optional inbound → CC thread on test | Sample thread parity |
| **WBI-P10 Automation hygiene** (phase 6) | V-601 `automatedReplyMode=OFF` no auto-send; V-602 no `WhatsAppAi*` import in quick-actions graph scan | Not required | — |
| **WBI-P6 Meta depth** (phase 7) | V-701 Graph client contract mocks | G-META-01 ES exchange; G-META-02 template sync | Owner-approved pilot org only |
| **WBI-P13 Future AI attach** (phase 8) | V-801 NOOP provider boundary | Not required | — |

## 4. Scenario register (mock CI — detail)

| ID | Phase | Type | Assertion | Closes finding |
|----|-------|------|-----------|----------------|
| V-101 | 1 | Integration | Valid HMAC → 200 + durable event row | — |
| V-102 | 1 | Integration | Invalid HMAC → 401/403, no tenant write | — |
| V-103 | 1 | Integration | Wrong verify token → challenge fails | P0-003 |
| V-104 | 1 | Integration | GET verify **without** `phone_number_id` succeeds (Meta standard) | P0-027, P0-003 |
| V-105 | 1 | Integration | Two orgs same `phone_number_id` → quarantine, **no** cross-tenant message | **P0-004, P0-009** |
| V-106 | 1 | Integration | Unknown `phone_number_id` → quarantine + alert metric | P0-009 |
| V-107 | 1 | Unit | Idempotent `externalEventId` replay | — |
| V-201 | 2 | Unit | `addon.whatsapp` false → send API 403 | P0-006 |
| V-202 | 2 | Unit | Suspension policy blocks outbound only (per billing contract) | — |
| V-301 | 3 | Integration | Handler returns before Graph completes; job processes send | P0-015 |
| V-302 | 3 | Integration | `DISPATCH_UNCERTAIN` → reconcile job resolves | P0-016 |
| V-303 | 3 | Integration | Provider accept + simulated crash → single provider id | P0-001 |
| V-401 | 4 | Integration | Legacy `OrgWhatsAppConfig` → split entities readable | P0-008 |
| V-402 | 4 | Unit | Route inbound to correct org by global registry | P0-004 |
| V-403 | 4 | Integration | **Negative:** collision fixture must never attach to wrong org | **P0-009** |
| V-501 | 5 | Integration | Projection skipped when flag off | — |
| V-502 | 5 | Integration | Reconciliation idempotent keys | — |
| V-601 | 6 | Integration | Webhook inbound does not auto-send when mode OFF | OD-WBI-004 |
| V-602 | 6 | Static | Dependency graph scan test | P0-025 |
| V-701 | 7 | Unit | Parse interactive/audio/video webhook types | P0-010 |
| V-801 | 8 | Unit | Mock `AiReplyProvider` blocked by policy | — |

**Regression policy:** Any merged PR that regresses a **required** row for its phase blocks release promotion until fixed.

## 5. Meta test gates (non-CI-default)

| Gate ID | Scenario | Phase | Admission |
|---------|----------|-------|-----------|
| G-META-01 | Embedded Signup token exchange → config row | 7 | Test app credentials in CI secret store; manual/nightly workflow |
| G-META-02 | Template create/status poll | 7 | Sandbox WABA |
| G-META-03 | Production callback URL verify | 1 (pre-prod) | **Owner** Business Manager change on prod app |
| G-META-04 | Tech Provider credit line | — | **Out of repo** — Owner explicit |

Live Meta jobs **must not** run on every PR (flake, rate limits). Coordinator schedules before phase exit.

## 6. Production verification rows

| ID | Activity | Read-only | Blocks `PRODUCTION_VERIFIED` |
|----|----------|-----------|------------------------------|
| P-V-01 | VPS log redaction spot-check | Yes | AUTHORITY_ACTIVE promotion |
| P-V-02 | `/api/v1/health` + WA backlog metric | Yes | Phase 3+ |
| P-V-03 | 24h quarantine rate < threshold (Owner parameter) | Yes | Phase 1 cutover sign-off |
| P-V-04 | Entitlement deny on prod org without addon | Yes (test org) | Phase 2 |

Record outcomes in `architecture/whatsapp/evidence/PRODUCTION_BASELINE.md` when executed.

## 7. Cross-module contract tests

| Port / module | Scenarios | Layer |
|---------------|-----------|-------|
| Billing entitlement resolver | V-201, V-202 | Mock |
| Communication projection | V-501, V-502 | Mock + optional Meta test |
| Booking operational read port | Quick-action contract smoke | Mock |
| IAM permissions | Connect vs inbox negative | Mock |

## 8. WBI-P0-004 / P0-009 certification bundle

Before **production webhook** admission, evidence **must** include:

1. CI run link with **V-105**, **V-106**, **V-403** green on release SHA.
2. Staging (or production read-only) **G-DATA-004-01** output — empty duplicate set ([`DATA_MIGRATION_AND_CUTOVER_PLAN.md`](DATA_MIGRATION_AND_CUTOVER_PLAN.md) §3.1).
3. Meta test **G-META-03** on non-prod URL before prod URL switch.

## 9. Traceability to P1 acceptance

Owner decision minimum scenarios remain binding per [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) §6; this matrix **operationalizes** them into IDs and phases.

## 10. Implementation authorization

| Item | Status |
|------|--------|
| Add/run scenario tests | **NOT AUTHORIZED** until P2 admission active |
| Claim `PRODUCTION_VERIFIED` | Requires P-V rows + Owner deploy evidence |