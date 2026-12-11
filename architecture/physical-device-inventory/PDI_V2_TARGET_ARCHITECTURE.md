# PDI V2 — Target architecture (documentation baseline)

**Workstream:** PDI-P1 · **Status:** TARGET (not implemented) · **Registry:** `AUDIT_IN_PROGRESS`  
**Owner decisions:** [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md)  
**Implementation authorized:** NO (separate admission)

## Purpose

Define the approved **target** for Master Admin Physical Device Inventory V2: unified hub, permission-aware projections, DetailDrawer experience, read-model contracts, security/MFA alignment, and strict module boundaries — without runtime changes in PDI-P1.

## Target system context

```mermaid
flowchart TB
  subgraph MA[Master Admin UI]
    HUB[Unified PDI Hub]
    DRW[Device Detail Drawer]
  end
  subgraph BE[PDI read APIs]
    LIST[List + summary read model]
    DET[Detail read model]
    MON[Identity monitoring projection]
  end
  subgraph AUTH[Platform authorities]
    VEH[Vehicle registry VO]
    ORG[Organization IAM]
    DIMO[DIMO mirror read]
    VDC[VDC runtime state read-only links]
  end
  HUB --> LIST
  HUB --> MON
  DRW --> DET
  LIST --> VEH
  LIST --> ORG
  DET --> VEH
  DET --> ORG
  MON --> DIMO
  DRW -. optional authorized .-> VDC
```

## Architectural invariants

1. **Single hub** (OD-PDI-001) — no `stock` / `monitoring` tab split; monitoring is integrated, not a separate primary navigation mode.
2. **Semantic separation** — `PhysicalDevice.inventoryStatus` / lifecycle ≠ `PdiIdentityDriftReasonCode` / connectivity runtime (VDC).
3. **Projections, not new identity stores** (OD-PDI-002) — vehicle/org labels from canonical Core read contracts; server-side field authorization.
4. **Platform MFA** (OD-PDI-003) — reuse `iam-mfa` step-up actions; document unresolved sensitive-read gaps.
5. **Writes default-off in production** (OD-PDI-004) until explicit operational authorization.
6. **No premature AUTHORITY_ACTIVE** (OD-PDI-005).

## Deliverable index (PDI-P1)

| # | Document |
|---|----------|
| 1 | [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) |
| 2 | This file |
| 3 | [governance/AUTHORITY_BOUNDARIES.md](governance/AUTHORITY_BOUNDARIES.md) |
| 4 | [evidence/PDI_P1_FINDINGS_TARGET_TRACEABILITY_MATRIX.md](evidence/PDI_P1_FINDINGS_TARGET_TRACEABILITY_MATRIX.md) |
| 5 | [evidence/PDI_P1_UNIFIED_INVENTORY_INFORMATION_ARCHITECTURE.md](evidence/PDI_P1_UNIFIED_INVENTORY_INFORMATION_ARCHITECTURE.md) |
| 6 | [evidence/PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md](evidence/PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md) |
| 7 | [evidence/PDI_P1_DEVICE_DETAIL_DRAWER_CONTRACT.md](evidence/PDI_P1_DEVICE_DETAIL_DRAWER_CONTRACT.md) |
| 8 | [evidence/PDI_P1_BACKEND_API_TARGET_CONTRACT.md](evidence/PDI_P1_BACKEND_API_TARGET_CONTRACT.md) |
| 9 | [evidence/PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md](evidence/PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md) |
| 10 | [evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md](evidence/PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) |
| 11 | [evidence/PDI_P1_FEUX_I18N_ACCEPTANCE_CONTRACT.md](evidence/PDI_P1_FEUX_I18N_ACCEPTANCE_CONTRACT.md) |
| 12 | [evidence/PDI_P1_CROSS_WORKSTREAM_ISOLATION_CONTRACT.md](evidence/PDI_P1_CROSS_WORKSTREAM_ISOLATION_CONTRACT.md) |
| 13 | [evidence/PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md](evidence/PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md) |
| 14 | [evidence/PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md](evidence/PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md) |
| 15 | [evidence/PDI_P1_COMPLETION_EVIDENCE.md](evidence/PDI_P1_COMPLETION_EVIDENCE.md) |
| — | [evidence/PDI_P1_P2_IMPLEMENTATION_DECOMPOSITION.md](evidence/PDI_P1_P2_IMPLEMENTATION_DECOMPOSITION.md) (planning input) |
| — | [evidence/PDI_P1_F008_REMEDIATION_DESIGN.md](evidence/PDI_P1_F008_REMEDIATION_DESIGN.md) |
| Seal | [evidence/PDI_P1_FINAL_SECURITY_DECISION_SEAL.md](evidence/PDI_P1_FINAL_SECURITY_DECISION_SEAL.md) |
| P2 plan | [plans/PDI_MASTER_IMPLEMENTATION_PLAN.md](plans/PDI_MASTER_IMPLEMENTATION_PLAN.md) |
| — | [evidence/PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md](evidence/PDI_P1_APPROVED_ADDITIONAL_REQUIREMENTS.md) |

## Baseline references

- P0 seal: [evidence/PDI_P0_FINAL_AUDIT_SEAL.md](evidence/PDI_P0_FINAL_AUDIT_SEAL.md) @ merge `ae68a7f51713c54e210d448df42cfca48fcb8c0a`
- Findings: 16 total (P1=3, P2=11, P3=2) — [evidence/PDI_P0_FINDINGS_REGISTER.md](evidence/PDI_P0_FINDINGS_REGISTER.md)