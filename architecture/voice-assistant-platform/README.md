# Voice Assistant Platform — architecture authority

| Field | Value |
|-------|-------|
| **Logical domain** | **Core** platform (owner 2026-11-19) |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` |
| **Authority-native status** | P0 repository audit **COMPLETE** (2025-12-11) · Production baseline **PARTIAL** |
| **Workstream ID** | `VAI` (provisional label for Cursor Projects) |
| **P0 seal** | `evidence/P0_FINAL_SEAL_EVIDENCE.md` (2026-12-11) |

## Mandatory entry documents

1. [AUDIT_MANIFEST.md](AUDIT_MANIFEST.md)
2. [CURRENT_STATE.md](CURRENT_STATE.md)
3. [AGENT_CONTRACT.md](AGENT_CONTRACT.md)
4. [AUTHORITY_MAP.md](AUTHORITY_MAP.md)
5. [IMPLEMENTATION_INVENTORY.md](IMPLEMENTATION_INVENTORY.md)
6. [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md)
7. [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md)
8. [evidence/EVIDENCE_INDEX.md](evidence/EVIDENCE_INDEX.md)
9. [research/CHANGE_LEDGER.md](research/CHANGE_LEDGER.md)
10. [decisions/OWNER_REQUIREMENTS.md](decisions/OWNER_REQUIREMENTS.md)
11. [evidence/P0_FINAL_SEAL_EVIDENCE.md](evidence/P0_FINAL_SEAL_EVIDENCE.md)
12. [evidence/EVIDENCE_DEFERRAL_REGISTER.md](evidence/EVIDENCE_DEFERRAL_REGISTER.md)

## P1 target architecture (draft)

Mandatory index: [`p1/README.md`](p1/README.md) — **documentation only**; Owner decisions **pending**; production **NO-GO**.

## Supporting P0 audits

[PROVIDER_CAPABILITY_MATRIX.md](PROVIDER_CAPABILITY_MATRIX.md) · [MASTER_ADMIN_UX_AUDIT.md](MASTER_ADMIN_UX_AUDIT.md) · [END_TO_END_FLOW_AUDIT.md](END_TO_END_FLOW_AUDIT.md) · [SECURITY_AND_COMPLIANCE_AUDIT.md](SECURITY_AND_COMPLIANCE_AUDIT.md) · [BILLING_AND_ENTITLEMENT_AUDIT.md](BILLING_AND_ENTITLEMENT_AUDIT.md) · [CROSS_WORKSTREAM_DEPENDENCIES.md](CROSS_WORKSTREAM_DEPENDENCIES.md) · [TEST_COVERAGE_MATRIX.md](TEST_COVERAGE_MATRIX.md) · [PROGRESS_LEDGER.md](PROGRESS_LEDGER.md)

## Historical architecture memos (supporting, not SSOT)

`architecture/VOICE_AI_*_2026-07-*.md` — phase design evidence; reconcile via [CURRENT_STATE.md](CURRENT_STATE.md).

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
```