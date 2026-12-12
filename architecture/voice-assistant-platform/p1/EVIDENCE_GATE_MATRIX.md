# VAI P1 — Evidence gate matrix (deferrals preserved)

**Owner decision:** `VAI-OD-P0-DEFERRAL-01` — **no waivers**.  
**Owner topology:** `ODC-VAI-001` **APPROVED_CONDITIONAL** (F+) — architectural **direction** approved; **binding activation** of EL-native path per number requires evidence below.

## Staged evidence sequence (non-circular)

Resolves circularity between topology choice, technical validation, and PSTN certification **without weakening gates**:

```mermaid
flowchart LR
  S0[P1 docs + Owner ODC consolidated] --> S1[RO-VAI-03 inventory read-only]
  S1 --> S2[Staging / sandbox PSTN matrix authorized separately]
  S2 --> S3[Certify legacy path per org in non-prod]
  S3 --> S4[Certify EL-native path subset in non-prod]
  S4 --> S5[DEFERRAL-04 productive PSTN canary authorized separately]
  S5 --> S6[Per-number routing authority switch + rollback drill]
  S6 --> S7[Binding topology activation on production]
```

| Stage | Entry gate | Exit artifact | Does **not** waive |
|-------|------------|---------------|---------------------|
| S0 | P1 consolidation complete | This matrix + ODC register | DEFERRAL-01..06 |
| S1 | RO-VAI-03 authorized | Redacted inventory attestation | Assuming provider capabilities |
| S2 | Spend cap + non-prod env | Test call matrix plan | DEFERRAL-04 |
| S3–S4 | Implementation in scope (future P2+) | Per-path certification report | Production NO-GO |
| S5 | Owner PSTN authorization | E2E attestation | General availability |
| S6 | ODC-VAI-001 operational checklist | Routing audit: one authority/number | Dual processing |
| S7 | DSRG deploy authorization | Production activation record | Kill switches |

**P1 consolidation** completes **S0** only. **S1–S7** remain future gated operations.

| Deferral | Decisions affected | Class |
|----------|-------------------|--------|
| DEFERRAL-01 production_voice_env | ODC-VAI-002, master implementation plan | **BLOCKED_PARTIAL** |
| DEFERRAL-02 production_voice_db_counts | Data migration, adoption metrics | **BLOCKED_PARTIAL** |
| DEFERRAL-03 provider_live_inventory | **ODC-VAI-001** binding topology | **BLOCKED** |
| DEFERRAL-04 productive_pstn_e2e | Production NO-GO supersession | **BLOCKED** |
| DEFERRAL-05 stripe_voice_sku_mapping | COM implementation, ODC-VAI-005 | **BLOCKED** |
| DEFERRAL-06 master_admin_live_screenshots | ODC-VAI-004 final UX acceptance | **BLOCKED_PARTIAL** |

## Read-only verification requests (separate authorization)

| ID | System | Scope | Redaction | Gate |
|----|--------|-------|-----------|------|
| RO-VAI-01 | Production VPS | Env **key names** + flag booleans | No secrets | Before IMP plan |
| RO-VAI-02 | Production DB | Aggregate voice table counts | No PII | Before migration |
| RO-VAI-03 | Twilio/EL APIs | Read inventory | No auth tokens in repo | Before **binding topology activation** (ODC-VAI-001 direction approved CONDITIONAL F+) |
| RO-VAI-04 | Stripe dashboard | Voice SKU mapping read | No secret keys | Before paid launch design lock |
| RO-VAI-05 | Staging Master FE | Playwright screenshots | Sanitized data | Before UX sign-off |

**Not authorized under P1 operation.**

## Lifecycle precision (post-merge reconciliation)

Coarse P1 terminal label `P2_MASTER_PLAN_ENTRY_READINESS=BLOCKED` remains **frozen** in [`../evidence/P1_TERMINAL_CERTIFICATION_2026-12-12.md`](../evidence/P1_TERMINAL_CERTIFICATION_2026-12-12.md). Authoritative staged mapping of deferrals to plan preparation (**A**), plan admission (**B**), implementation phases (**C**), migration (**D**), provider certification (**E**), and production activation (**F**): [`EVIDENCE_GATE_RECONCILIATION.md`](EVIDENCE_GATE_RECONCILIATION.md). **No deferral waived.**