# PRS — target architecture (P1 normative)

**Phase:** P1 — architecture and documentation only.  
**Registry:** `AUDIT_IN_PROGRESS` (not `AUTHORITY_ACTIVE`).  
**Product implementation:** **NOT GRANTED** until P2 plan admission.

## Purpose

Normative target for **Master Admin Prospects & Acquisition Center**: platform-global pre-customer research, qualification, acquisition, Mistral-assisted intelligence, CSV bidirectional research contract, guided conversion to Organizations — without duplicating IAM, Organizations, Billing, or Catalog authority.

## Architectural domains

| Domain | Owns | Must not own |
|--------|------|----------------|
| **Research** | Company identity keys, locations, contacts (research), digital presence, fleet estimates, sources, versioned research snapshots, import/AI proposals, provenance | Acquisition assignment, lifecycle terminal states, contact eligibility enforcement, billing |
| **CRM (acquisition)** | Lifecycle, priority, assignment, activities, tasks, eligibility/suppression, conversion linkage, retention state | Organization legal entity creation, subscriptions, user invites |

**Write rule:** No CSV import or Mistral output may directly mutate protected CRM fields. All external input → **preview → authorized admission**.

## Canonical documents (P1)

| Document | Role |
|----------|------|
| [CANONICAL_DATA_MODEL.md](CANONICAL_DATA_MODEL.md) | Entities, relations, field ownership matrix |
| [CSV_RESEARCH_CONTRACT_V1.md](CSV_RESEARCH_CONTRACT_V1.md) | Bidirectional research CSV **v1.1.0-draft** (46 columns) |
| [DURABLE_RESEARCH_IDENTITY_CONTRACT.md](DURABLE_RESEARCH_IDENTITY_CONTRACT.md) | Export/ref identity + durable import idempotency |
| [IMPORT_SYNCHRONIZATION_CONTRACT.md](IMPORT_SYNCHRONIZATION_CONTRACT.md) | Unified ingestion pipeline |
| [ENTITY_RESOLUTION_CONTRACT.md](ENTITY_RESOLUTION_CONTRACT.md) | Deterministic identity & merge |
| [MISTRAL_INTEGRATION_CONTRACT.md](MISTRAL_INTEGRATION_CONTRACT.md) | AI flows via existing Mistral stack |
| [ACQUISITION_LIFECYCLE_CONTRACT.md](ACQUISITION_LIFECYCLE_CONTRACT.md) | State machine |
| [LEAD_SCORING_CONTRACT.md](LEAD_SCORING_CONTRACT.md) | Deterministic score + AI intelligence separation |
| [ACTIVITIES_TASKS_CONTRACT.md](ACTIVITIES_TASKS_CONTRACT.md) | Activities, notes, tasks |
| [MASTER_ADMIN_UI_UX_CONTRACT.md](MASTER_ADMIN_UI_UX_CONTRACT.md) | MA surfaces & navigation |
| [GEOGRAPHIC_VIEW_CONTRACT.md](GEOGRAPHIC_VIEW_CONTRACT.md) | Map & geocoding |
| [CUSTOMER_CONVERSION_CONTRACT.md](CUSTOMER_CONVERSION_CONTRACT.md) | Guided conversion orchestration |
| [SECURITY_COMPLIANCE_CONTRACT.md](SECURITY_COMPLIANCE_CONTRACT.md) | IAM, privacy, outreach gates |
| [DATA_RETENTION_CONTRACT.md](DATA_RETENTION_CONTRACT.md) | Retention & erasure |
| [API_CONTRACT.md](API_CONTRACT.md) | REST contracts |
| [INFRASTRUCTURE_CONTRACT.md](INFRASTRUCTURE_CONTRACT.md) | PG, Redis, BullMQ |
| [FINDINGS_COVERAGE_MATRIX.md](FINDINGS_COVERAGE_MATRIX.md) | P0 traceability |
| [OPEN_PARAMETERS_REGISTER.md](OPEN_PARAMETERS_REGISTER.md) | Unresolved parameters |
| [DEPENDENCY_MATRIX.md](DEPENDENCY_MATRIX.md) | Cross-workstream deps |
| [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md) | Owner decisions 001–020 |

## Implementation phase skeleton (governed lifecycle)

| Phase | Owner gate | Scope |
|-------|------------|-------|
| **PRS-P1** | Documentation | Target architecture + **parameter consolidation** (complete) |
| **PRS-P2** | **P2-ADMISSION** explicit Owner approval | Master implementation plan only |
| **PRS-P3** | After P2 admission | Data model, identity, security foundation |
| **PRS-P4** | After P2 admission | CSV contract, import/export, entity resolution |
| **PRS-P5** | After P2 admission | MA overview, detail, geographic view |
| **PRS-P6** | After P2 admission | Mistral existing-prospect research, scoring, lifecycle, tasks |
| **PRS-P7** | After P2 admission | Conversion, manual compliance UI |
| **PRS-P8** | After P2 admission | Certification & regression evidence |
| **PRS-P9** | **Separate production release admission** (PRS-OP-016 Option C) | Production strategy, migration, cutover — **deferred**; readiness prep in P2–P8 |

Refinement occurs in P2 master plan; sequence not immutable. **No** autonomous P3–P8 product execution without P2 admission.

## Explicit prohibitions (Owner)

- No new modular AI Gateway or additional AI providers (reuse `LlmGatewayService` + `MistralLlmService`).
- No dedicated acquisition microservice, separate DB, or extra VPS.
- No automatic marketing outreach or campaign automation.
- No autonomous merge / production deploy from P1 documentation.

## Evidence

- P0: [evidence/P0_FINAL_SEAL_EVIDENCE.md](evidence/P0_FINAL_SEAL_EVIDENCE.md)
- P1: [evidence/P1_OWNER_DECISION_CONSOLIDATION.md](evidence/P1_OWNER_DECISION_CONSOLIDATION.md) · [evidence/P1_ARCHITECTURE_CERTIFICATION.md](evidence/P1_ARCHITECTURE_CERTIFICATION.md)