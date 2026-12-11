# Prospects & Acquisition Center — module authority (bootstrap)

| Field | Value |
|-------|-------|
| **Workstream** | PRS |
| **Phase** | P0 — read-only current-state audit |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` (from `NOT_STARTED`, 2026-12-10) |
| **Authority-native status** | P0 repository audit **COMPLETE** · Production read-only **NOT_EXECUTED** |
| **Strategic target** | Canonical SYNQDRIVE Rental pre-customer research, qualification, acquisition, and conversion authority |
| **Baseline SHA (audit)** | `ae68a7f51713c54e210d448df42cfca48fcb8c0a` (`origin/main` at audit start) |

## Mandatory entry documents (P0)

| Document | Purpose |
|----------|---------|
| [CURRENT_STATE.md](CURRENT_STATE.md) | Verified repository behavior vs owner expectations |
| [IMPLEMENTATION_INVENTORY.md](IMPLEMENTATION_INVENTORY.md) | Complete path inventory |
| [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md) | PRS-F-XXX verified findings |
| [FIELD_MAPPING_MATRIX.md](FIELD_MAPPING_MATRIX.md) | Historical research ↔ product contracts |
| [CSV_CONTRACT_AUDIT.md](CSV_CONTRACT_AUDIT.md) | Import/export and template semantics |
| [AI_ENRICHMENT_AUDIT.md](AI_ENRICHMENT_AUDIT.md) | AI Enrich purpose and recommendation |
| [UI_UX_AUDIT.md](UI_UX_AUDIT.md) | Master Admin UI conformance |
| [SECURITY_COMPLIANCE_AUDIT.md](SECURITY_COMPLIANCE_AUDIT.md) | Auth, GDPR, marketing compliance gaps |
| [DEPENDENCY_MATRIX.md](DEPENDENCY_MATRIX.md) | Cross-module ownership |
| [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) | Pending Owner decisions |
| [evidence/P0_AUDIT_EVIDENCE.md](evidence/P0_AUDIT_EVIDENCE.md) | Commands, tests, reproductions |
| [evidence/DEFERRED_VERIFICATION_REGISTER.md](evidence/DEFERRED_VERIFICATION_REGISTER.md) | Blocked / unexecuted verification |
| [evidence/P0_FINAL_SEAL_EVIDENCE.md](evidence/P0_FINAL_SEAL_EVIDENCE.md) | Final reconciliation & CI seal |
| [PROGRESS_LEDGER.md](PROGRESS_LEDGER.md) | Workstream-local ledger (append-only) |

## Validation

```bash
bash architecture/scripts/validate-module-registry.sh
```

## Related evidence (not authority)

- [P5_B3_PR4 catalog semantic audit](../platform-reorientation/evidence/P5_B3_PR4_CATALOG_PROSPECTS_SEMANTIC_AUDIT_2026-11-18.md) — audit hooks for mutating prospect APIs