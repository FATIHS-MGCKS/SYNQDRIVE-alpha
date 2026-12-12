# EMI P1 — Target Architecture & Entitlements Report

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_EMI_P1_TARGET_ARCHITECTURE_AND_ENTITLEMENTS` |
| **Workstream** | EMI — Email Infrastructure & Resend Integration |
| **Implementation** | **NOT AUTHORIZED** |
| **Owner decisions** | **10/10 APPROVED** — see `DECISION_REGISTER.md` |
| **Predecessor** | PR [#2621](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2621) (merge **not** executed by agent) |
| **Registry** | Outbound Email **`AUDIT_IN_PROGRESS`** (no `AUTHORITY_ACTIVE` promotion) |

## Executive summary

P1 records Owner-approved target architecture for unified **Outbound Email** authority, IAM integration on Resend ledger, fail-closed custom domains, zero-price org email add-on, hybrid quotas, canonical suppression, backend-only credentials, transactional-only scope, **Master EMC** under Integrations → Email → Resend, and **Organization Communication Center → Channels → Email** as the sole org configuration surface (retire competing Email Settings tab after parity).

## Deliverables (architecture/outbound-email/)

| Document | Role |
|----------|------|
| `TARGET_ARCHITECTURE.md` | System target |
| `DECISION_REGISTER.md` | Authoritative OD-001–010 |
| `AUTHORITY_MAP.md` | P1 target authority section appended |
| `EMAIL_DISPATCH_CONTRACT.md` | Single dispatch port |
| `DOMAIN_LIFECYCLE_CONTRACT.md` | Global uniqueness + lifecycle |
| `ENTITLEMENT_AND_BILLING_CONTRACT.md` | Add-on EUR 0 |
| `USAGE_AND_QUOTA_CONTRACT.md` | Hybrid metering |
| `SUPPRESSION_AND_REPUTATION_CONTRACT.md` | Canonical suppression |
| `MASTER_ADMIN_UI_CONTRACT.md` | EMC tabs, no API keys |
| `ORGANIZATION_COMMUNICATION_CENTER_CONTRACT.md` | CC canonical route |
| `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` | Signature + redirects |
| `SECURITY_AND_PRIVACY_CONTRACT.md` | Security bindings |
| `PROVIDER_VALIDATION_MATRIX.md` | Future V-TEST matrix |
| `CROSS_WORKSTREAM_DEPENDENCIES.md` | P0 + EMI-WS gates (OD-gated in P1) |
| `FINDINGS_TRACEABILITY_MATRIX.md` | P0 → OD → acceptance |
| `ACCEPTANCE_REQUIREMENTS.md` | MA + Org matrices |
| `evidence/P1_PREDECESSOR_ADMISSION.md` | Predecessor posture |

## Independent architecture review (P1 closeout)

| Check | Result |
|-------|--------|
| 10 Owner decisions in `DECISION_REGISTER.md` | **PASS** |
| Communication Center amendment (OD-008) | **PASS** |
| P0 findings traced | **PASS** (`FINDINGS_TRACEABILITY_MATRIX.md`) |
| No duplicate email dispatch authority in target | **PASS** |
| No org Email Settings in target state | **PASS** (after migration) |
| No API-key management UI | **PASS** |
| Billing/entitlement via existing authorities | **PASS** |
| Security/compliance contracts | **PASS** (no legal certification claimed) |
| Migration contract complete | **PASS** (P2 implementation) |

## Remaining Owner decisions

**None** — all ten ODs approved in Owner instruction. Operational parameters for P2 (exact add-on SKU slug, quota default numbers, feature flag names) are **implementation parameters**, not new Owner decisions unless Billing/Catalog disagree.

## Next operation

**`EMI-P2_MASTER_IMPLEMENTATION_PLAN`** — sequence Billing SKU, IAM unification, policy fail-closed, CC UX consolidation, Master EMC, provider validation operations (with explicit mutation authorization).

## ARCHITECTURE_GOVERNANCE

```
ARCHITECTURE_GOVERNANCE
- substantive_change: YES
- affected_modules: Outbound Email
- authority_updates: architecture/outbound-email/* (P1 target contracts)
- registry_review:
 - module: Outbound Email
 result: UNCHANGED
 registry_status_before: AUDIT_IN_PROGRESS
 registry_status_after: AUDIT_IN_PROGRESS
 reason: P1 target documentation only; no promotion gate satisfied
- cross_module_authorities_reviewed: Billing, Product Catalog, Users & IAM, Platform Admin, Communication (cross-refs)
- authority_validators: N/A
- central_registry_validator: pass (local)
- SynqDrive Code → Changes: not updated (docs-only)
- SynqDrive Code → Architektur: not updated (docs-only)
```