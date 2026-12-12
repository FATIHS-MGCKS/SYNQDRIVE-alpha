# WBI P1 — Verification and Acceptance Contract

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE` |
| **Phase** | P1 — test strategy contract only |
| **Implementation** | **NOT AUTHORIZED** |
| **Production verification** | **NOT_STARTED** (inherits P0) |

## 1. Purpose

Define **how future WBI implementation phases will be accepted**: test layers, **mocked vs live Meta** gates, and minimum evidence before `MERGED` vs `PRODUCTION_VERIFIED` claims.

## 2. Verification vocabulary

| Level | Meaning |
|-------|---------|
| **Unit** | Provider parse/send with HTTP mocked; pure policy/intent |
| **Integration (repo)** | NestJS + Postgres; webhook controller; org scope |
| **Contract** | Cross-module ports (booking read, document bundle, billing entitlement mock) |
| **Meta sandbox / dev** | Live Graph against Meta test app—**gated** secrets |
| **Staging / production** | Owner-authorized deploy + read-only or soak tests |

Lifecycle labels per `AGENTS.md`: do not equate merge with production verification.

## 3. Test architecture (target)

```text
                    ┌─────────────────────────┐
                    │ Acceptance scenarios     │
                    │ (per Owner OD / CAP)     │
                    └───────────┬─────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          ▼                     ▼                     ▼
   Unit + contract        Integration (PG)     Meta live gate
   (default CI)           (CI optional job)    (manual / nightly)
```

## 4. Mocked Meta (default CI)

| Area | Mock approach | Existing P0 evidence |
|------|---------------|----------------------|
| Webhook HMAC | Fixtures + invalid signature cases | `whatsapp-webhook.http-security.integration.spec.ts` |
| Webhook verify GET | **Add** case without `phone_number_id` (P0-027 gap) | Partial coverage |
| Graph send | `fetch` mock / stub provider | Provider unit tests |
| Status webhooks | Payload fixtures | Provider parse tests |
| Idempotency | Duplicate `externalEventId` | Webhook service tests |

**CI policy:** All mocked tests **required** on PR touching `whatsapp/` or gateway code.

## 5. Live Meta gates (non-default)

| Gate | When required | Admission |
|------|---------------|-----------|
| **G-META-01** | First Embedded Signup PR | Meta test app credentials in CI secret store |
| **G-META-02** | Template Graph sync | App Review sandbox |
| **G-META-03** | Production webhook URL | Owner deploy + Meta Business Manager change |
| **G-META-04** | Tech Provider credit line | **Owner explicit** — out of repo |

Live tests **must not** run on every PR (cost, flake, rate limits). Nightly or pre-release workflow **PROPOSED**.

## 6. Acceptance by Owner decision

| OD | Minimum acceptance (target) |
|----|----------------------------|
| **001** Multi-number | Migration integration test; routing unit tests; no `findFirst` ambiguity test |
| **002** Entitlement | Route guard tests with mocked resolver; negative send tests |
| **003** Meta API | Mocked Graph contract tests + **one** live send/receive in gated job |
| **004** Automation OFF | Webhook does not auto-send when OFF; quick actions without `WhatsAppAi*` imports test |
| **005** CC cutover | Reconciliation integration; projection flag tests |
| **006** Gateway | Verify challenge matrix; quarantine unknown ID; signature failure |
| **007** Resilience | Worker job tests; uncertain dispatch → reconcile; operator replay auth |

## 7. Capability acceptance mapping (summary)

| Status bucket | Acceptance bar |
|---------------|----------------|
| **IMPLEMENTED → PRODUCTION_VERIFIED** | Mocked CI + staged live soak + VPS read-only checklist |
| **PARTIAL → IMPLEMENTED** | Named scenarios close P0 finding |
| **MISSING** | New tests in acceptance matrix row |

Full CAP rows: [`FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md`](FINDINGS_CAPABILITY_TRACEABILITY_MATRIX.md).

## 8. Security/compliance verification

| Control | Test type |
|---------|-----------|
| Tenant isolation | Multi-org fixture webhook routing |
| Kill switches | Feature flag integration tests |
| Erasure | **PROPOSED** — compliance test suite when workflow exists |
| Audit | Assert audit calls on consent + connect |

Details: [`SECURITY_COMPLIANCE_ARCHITECTURE.md`](SECURITY_COMPLIANCE_ARCHITECTURE.md).

## 9. Billing verification

| Scenario | Method |
|----------|--------|
| Addon inactive blocks send | Guard unit test |
| Meter emitted once per message | Worker test with Billing port mock |
| Suspension mode | Table-driven policy tests per Owner choice |

Contract: [`BILLING_USAGE_CONTRACT.md`](BILLING_USAGE_CONTRACT.md).

## 10. AI boundary verification

| Test | Assertion |
|------|-----------|
| Router graph import scan | No `ChatService` / LLM SDK |
| `automatedReplyMode=OFF` | No provider send from auto path |
| Future `AiReplyProvider` mock | Policy can block provider output |

## 11. Production VPS audit (required before AUTHORITY_ACTIVE)

Per `MODULE_AUTHORITY_STANDARD.md`:

- Read-only: log redaction, health endpoints, webhook error rates
- Record in `evidence/PRODUCTION_BASELINE.md` when executed
- **Does not** authorize deploy or data mutation

## 12. P1 documentation acceptance (this deliverable)

- [x] Seven P1 artifacts under `architecture/whatsapp/p1/`
- [x] Traceability matrix WBI-P0-001–036 + CAP-01–50
- [x] Cross-workstream register statuses
- [ ] Implementation PRs reference scenario IDs from this contract (future)

## 13. Non-goals

- This contract does **not** add CI jobs in P1.
- Does **not** claim Meta App Review complete (CAP-48 **NOT_APPLICABLE** in P0).