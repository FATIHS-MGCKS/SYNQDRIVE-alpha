# POPS-P1 — Platform & Operations canonical target architecture

**Workstream:** Documentation-only target architecture and Owner Decision reconciliation  
**Branch:** `cursor/pops-p1-target-architecture-4548`  
**Admission:** `00_P1_ADMISSION_AND_BASELINE.md`  
**Binding decisions:** `02_APPROVED_OWNER_DECISION_REGISTER.md` (INC-01 … SEC-01)

## Deliverable index (1–42)

| # | Filename | Title |
|---|----------|-------|
| 1 | [`00_P1_ADMISSION_AND_BASELINE.md`](00_P1_ADMISSION_AND_BASELINE.md) | Admission and baseline report |
| 2 | [`01_CANONICAL_TARGET_ARCHITECTURE.md`](01_CANONICAL_TARGET_ARCHITECTURE.md) | Canonical target architecture |
| 3 | [`02_APPROVED_OWNER_DECISION_REGISTER.md`](02_APPROVED_OWNER_DECISION_REGISTER.md) | Approved Owner Decision register |
| 4 | [`03_OWNER_DECISION_EVIDENCE_INDEX.md`](03_OWNER_DECISION_EVIDENCE_INDEX.md) | Owner Decision evidence index |
| 5 | [`04_CANONICAL_AUTHORITY_AND_OWNERSHIP_MATRIX.md`](04_CANONICAL_AUTHORITY_AND_OWNERSHIP_MATRIX.md) | Canonical authority and ownership matrix |
| 6 | [`05_CENTRAL_INCIDENT_ARCHITECTURE.md`](05_CENTRAL_INCIDENT_ARCHITECTURE.md) | Central incident architecture |
| 7 | [`06_INCIDENT_LIFECYCLE_AND_STATE_TRANSITION_SPECIFICATION.md`](06_INCIDENT_LIFECYCLE_AND_STATE_TRANSITION_SPECIFICATION.md) | Incident lifecycle and state transitions |
| 8 | [`07_INCIDENT_PERSISTENCE_AND_LOGICAL_DATA_MODEL.md`](07_INCIDENT_PERSISTENCE_AND_LOGICAL_DATA_MODEL.md) | Incident persistence and logical data model |
| 9 | [`08_INCIDENT_IDENTITY_CORRELATION_AND_DEDUPLICATION.md`](08_INCIDENT_IDENTITY_CORRELATION_AND_DEDUPLICATION.md) | Incident identity, correlation, deduplication |
| 10 | `09_INCIDENT_INGESTION_AND_IDEMPOTENCY_SPECIFICATION.md` | Ingestion + idempotency contract |
| — | `00_WORKSTREAM_PHASE_BOUNDARIES.md` | P1 / P2 / P3+ vocabulary |
| 41 | `41_P1_FINAL_ARCHITECTURE_CERTIFICATION_MERGE_READINESS.md` | Final certification (bounded closeout) |
| 43 | `43_FINDINGS_INVENTORY_RECONCILIATION.md` | 53 vs 57 findings reconciliation |
| 11 | [`10_TEMPORAL_INTEGRITY_AND_EVENT_HISTORY_CONTRACT.md`](10_TEMPORAL_INTEGRITY_AND_EVENT_HISTORY_CONTRACT.md) | Temporal integrity and event history |
| 12 | [`11_CANONICAL_DIAGNOSTIC_CONTRACT.md`](11_CANONICAL_DIAGNOSTIC_CONTRACT.md) | Canonical diagnostic contract |
| 13 | [`12_DIAGNOSTIC_PROVIDER_ARCHITECTURE.md`](12_DIAGNOSTIC_PROVIDER_ARCHITECTURE.md) | Diagnostic provider architecture |
| 14 | [`13_MASTER_DASHBOARD_INTEGRATION_AND_BESTANDSSCHUTZ.md`](13_MASTER_DASHBOARD_INTEGRATION_AND_BESTANDSSCHUTZ.md) | Master Dashboard integration (Bestandsschutz) |
| 15 | [`14_MASTER_DASHBOARD_CROSS_AUTHORITY_CONFLICT_RESOLUTION.md`](14_MASTER_DASHBOARD_CROSS_AUTHORITY_CONFLICT_RESOLUTION.md) | Dashboard cross-authority conflict resolution (XWS-01..04) |
| 16 | [`15_CANONICAL_HEALTH_AUTHORITY_ARCHITECTURE.md`](15_CANONICAL_HEALTH_AUTHORITY_ARCHITECTURE.md) | Canonical health authority architecture |
| 17 | [`16_HEALTH_STATUS_SEMANTICS_AND_AGGREGATION_MATRIX.md`](16_HEALTH_STATUS_SEMANTICS_AND_AGGREGATION_MATRIX.md) | Health status semantics and aggregation |
| 18 | [`17_INTEGRATION_LIFECYCLE_AND_PROVIDER_CONTRACT.md`](17_INTEGRATION_LIFECYCLE_AND_PROVIDER_CONTRACT.md) | Integration lifecycle and provider contract |
| 19 | [`18_OPERATIONS_CENTER_INFORMATION_ARCHITECTURE.md`](18_OPERATIONS_CENTER_INFORMATION_ARCHITECTURE.md) | Operations Center information architecture |
| 20 | [`19_DRAWER_NAVIGATION_AND_DEEP_LINK_SPECIFICATION.md`](19_DRAWER_NAVIGATION_AND_DEEP_LINK_SPECIFICATION.md) | Drawer navigation and deep links |
| 21 | [`20_RESPONSIVE_UX_AND_ACCESSIBILITY_SPECIFICATION.md`](20_RESPONSIVE_UX_AND_ACCESSIBILITY_SPECIFICATION.md) | Responsive UX and accessibility |
| 22 | [`21_CONTEXTUAL_RUNBOOK_CENTER_ARCHITECTURE.md`](21_CONTEXTUAL_RUNBOOK_CENTER_ARCHITECTURE.md) | Contextual runbook center |
| 23 | [`22_RUNBOOK_REGISTRY_AND_INVESTIGATION_PROGRESS_MODEL.md`](22_RUNBOOK_REGISTRY_AND_INVESTIGATION_PROGRESS_MODEL.md) | Runbook registry and investigation progress |
| 24 | [`23_SEMANTIC_END_TO_END_I18N_ARCHITECTURE.md`](23_SEMANTIC_END_TO_END_I18N_ARCHITECTURE.md) | Semantic end-to-end i18n |
| 25 | [`24_HYBRID_OBSERVABILITY_ARCHITECTURE.md`](24_HYBRID_OBSERVABILITY_ARCHITECTURE.md) | Hybrid observability architecture |
| 26 | [`25_GRAFANA_DEEPLINK_AND_AUTHORIZED_LOG_ACCESS_CONTRACT.md`](25_GRAFANA_DEEPLINK_AND_AUTHORIZED_LOG_ACCESS_CONTRACT.md) | Grafana deep link and authorized log access |
| 27 | [`26_API_AND_SHARED_CONTRACT_SPECIFICATION.md`](26_API_AND_SHARED_CONTRACT_SPECIFICATION.md) | API and shared contracts |
| 28 | [`27_PERFORMANCE_CACHE_AND_RESOURCE_ARCHITECTURE.md`](27_PERFORMANCE_CACHE_AND_RESOURCE_ARCHITECTURE.md) | Performance, cache, and resources |
| 29 | [`28_RELIABILITY_RECOVERY_AND_FAILURE_MODES.md`](28_RELIABILITY_RECOVERY_AND_FAILURE_MODES.md) | Reliability and failure modes |
| 30 | [`29_CENTRAL_IAM_INTEGRATION_AND_PERMISSION_MATRIX.md`](29_CENTRAL_IAM_INTEGRATION_AND_PERMISSION_MATRIX.md) | Central IAM and permissions |
| 31 | [`30_DIAGNOSTIC_DATA_CLASSIFICATION_AND_REDACTION.md`](30_DIAGNOSTIC_DATA_CLASSIFICATION_AND_REDACTION.md) | Diagnostic classification and redaction |
| 32 | [`31_SECURITY_THREAT_MODEL_AND_AUDIT_ARCHITECTURE.md`](31_SECURITY_THREAT_MODEL_AND_AUDIT_ARCHITECTURE.md) | Security threat model and audit |
| 33 | [`32_CROSS_WORKSTREAM_OWNERSHIP_AND_DEPENDENCY_MATRIX.md`](32_CROSS_WORKSTREAM_OWNERSHIP_AND_DEPENDENCY_MATRIX.md) | Cross-workstream ownership |
| 34 | [`33_COMPATIBILITY_MIGRATION_AND_ROLLBACK.md`](33_COMPATIBILITY_MIGRATION_AND_ROLLBACK.md) | Compatibility, migration, rollback |
| 35 | [`34_COMPLETE_FINDINGS_TO_ARCHITECTURE_TRACEABILITY_MATRIX.md`](34_COMPLETE_FINDINGS_TO_ARCHITECTURE_TRACEABILITY_MATRIX.md) | Findings traceability (P0B register) |
| 36 | [`35_REPRODUCTION_AND_RUNTIME_EVIDENCE_RECONCILIATION.md`](35_REPRODUCTION_AND_RUNTIME_EVIDENCE_RECONCILIATION.md) | Reproduction and runtime evidence |
| 37 | [`36_ACCEPTANCE_AND_REGRESSION_CERTIFICATION_REQUIREMENTS.md`](36_ACCEPTANCE_AND_REGRESSION_CERTIFICATION_REQUIREMENTS.md) | Acceptance and certification requirements |
| 38 | [`37_INDEPENDENT_ARCHITECTURE_REVIEW_REPORT.md`](37_INDEPENDENT_ARCHITECTURE_REVIEW_REPORT.md) | Independent architecture review |
| 39 | [`38_REMAINING_OWNER_DECISIONS_AND_OPEN_CONSTRAINTS.md`](38_REMAINING_OWNER_DECISIONS_AND_OPEN_CONSTRAINTS.md) | Remaining Owner decisions |
| 40 | [`39_POPS_P2_READINESS_REPORT.md`](39_POPS_P2_READINESS_REPORT.md) | POPS P2 readiness report |
| 41 | — | *Reserved (not defined in repository)* |
| 42 | [`42_EVIDENCE_INDEX.md`](42_EVIDENCE_INDEX.md) | P1 evidence index |

> **Numbering note:** Deliverable **N** (1–42) maps to filename prefix `(N-1)` zero-padded (`01` → deliverable 2), except deliverable **1** = `00_` admission. Filename prefix **42** maps to deliverable **42**.

## Predecessors

- P0A discovery: [`../p0a/`](../p0a/)
- P0B deep audit: [`../p0b/`](../p0b/)

## Quick navigation by Owner Decision

| Decision | Primary docs |
|----------|--------------|
| INC-01 | `05_`–`08_`, `33_` |
| INC-02 | `10_` |
| INC-03 | `11_`–`12_` |
| XWS-01 | `13_`–`14_`, `26_`, `33_` |
| HEALTH-01 | `15_`–`16_` |
| NAV-01 / NAV-02 | `18_`–`20_` |
| RUN-01 | `21_`–`22_` |
| I18N-01 | `23_` |
| OBS-01 | `24_`–`25_` |
| SEC-01 | `29_`–`31_`, `30_` |