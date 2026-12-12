# EMI — Requirements traceability matrix (P2 plan)

**Closure states:** `PLANNED` (this document) · `IMPLEMENTED` · `TESTED` · `CERTIFIED` · `PRODUCTION_VERIFIED`  
Findings **do not close** on `PLANNED` alone.

## Root-cause overlays (preserved)

| Root cause | Findings | Security |
|------------|----------|----------|
| RC-IAM-DUAL-STACK | EMI-F-001, EMI-F-002 | EMI-SEC-001, EMI-SEC-002 |
| RC-DOMAIN-NAMESPACE | EMI-F-004, EMI-F-006 | EMI-SEC-004, EMI-SEC-005 |
| RC-SENDER-POLICY | EMI-F-005 | EMI-SEC-003 |
| RC-SUPPRESSION-PARTIAL | EMI-F-007 | EMI-SEC-006 |
| RC-PRODUCT-GATE | EMI-F-003 | — |
| RC-MASTER-UX-FRAGMENT | EMI-F-008, EMI-F-009, EMI-F-014 | — |

## Full matrix

| ID | Root cause | OD | Target requirement | Phase · subphase | Acceptance test | Evidence artifact | Closure criterion |
|----|------------|-----|---------------------|------------------|-----------------|-------------------|-------------------|
| EMI-F-001 | RC-IAM-DUAL-STACK | OD-001 | `EMAIL_DISPATCH_CONTRACT` IAM path | P3-S3, P5-S4 | Ledger + IAM regression | OutboundEmail rows for invite/reset | TESTED on cert branch |
| EMI-F-002 | RC-IAM-DUAL-STACK | OD-001, OD-004 | Truthful IAM dispatch states | P3-S3 | Invite integration; no outbox complete on no-send | IAM test + outbox audit | CERTIFIED P8 |
| EMI-F-003 | RC-PRODUCT-GATE | OD-005 | `ENTITLEMENT_AND_BILLING_CONTRACT` | P6-S1, P6-S2, P4-S2 | OA-06 | Catalog + entitlement PR link | Owner B params + TESTED |
| EMI-F-004 | RC-DOMAIN-NAMESPACE | OD-003, OD-006 | Domain cap + quotas | P4-S4, P6-S4, P6-S5 | Capacity exhaustion; provider matrix V-TEST | `PROVIDER_VALIDATION_EXECUTION_PLAN` | CERTIFIED P8 |
| EMI-F-005 | RC-SENDER-POLICY | OD-004 | Fail-closed CUSTOM_DOMAIN | P3-S2, P4-S3 | OA-05; backend contract | Policy unit tests | TESTED |
| EMI-F-006 | RC-DOMAIN-NAMESPACE | OD-003 | `DOMAIN_LIFECYCLE_CONTRACT` global claim | P4-S1 | Cross-tenant duplicate claim negative | Migration + uniqueness test | TESTED |
| EMI-F-007 | RC-SUPPRESSION-PARTIAL | OD-007 | `SUPPRESSION_AND_REPUTATION_CONTRACT` | P5-S3, P5-S5 | Webhook replay + suppression block retry | Event dedupe tests | TESTED |
| EMI-F-008 | RC-MASTER-UX-FRAGMENT | OD-008 | `MASTER_ADMIN_UI_CONTRACT` | P7-S2, P7-S3 | MA-01, MA-02, MA-06 | Playwright MA suite | CERTIFIED P8 |
| EMI-F-009 | RC-MASTER-UX-FRAGMENT | OD-008 | 9-locale EMC + CC | P7-S7 | MA-08; `i18n:check` | Locale dict diff | TESTED |
| EMI-F-010 | — | OD-002, OD-010 | Producer registry alignment | P5-S1 | Contract test on email types | Enum vs producer map | IMPLEMENTED + TESTED |
| EMI-F-011 | — | OD-009 | Ops env documentation | P3-S6 | Config audit in P8 | `.env.example` PR | IMPLEMENTED |
| EMI-F-012 | — | P0 | Registry `AUDIT_IN_PROGRESS` | P0 (done) | `validate-module-registry.sh` | Registry row | UNCHANGED until promotion gate |
| EMI-F-013 | — | P0 | Authority path | P0 (done) | Pointer docs | `architecture/outbound-email/` | CLOSED (docs) |
| EMI-F-014 | RC-MASTER-UX-FRAGMENT | OD-008 | `PROVIDER_VALIDATION_MATRIX` | P8-S4 | V-TEST platform sender + optional customer domain | Staging evidence only | PRODUCTION_VERIFIED optional |
| EMI-SEC-001 | RC-IAM-DUAL-STACK | OD-001, OD-004 | Same as F-002 | P3-S3 | Security negative: success without Resend accept | Integration | CERTIFIED |
| EMI-SEC-002 | RC-IAM-DUAL-STACK | OD-001 | Audit trail unity | P3-S3 | IAM mail on outbound ledger only | Audit log review | CERTIFIED |
| EMI-SEC-003 | RC-SENDER-POLICY | OD-004 | No silent fallback | P4-S3 | OA-05 | Policy characterization | CERTIFIED |
| EMI-SEC-004 | RC-DOMAIN-NAMESPACE | OD-003, OD-006 | Capacity admission | P4-S4, P6-S5 | Provider cap test | V-TEST / admin UI | CERTIFIED |
| EMI-SEC-005 | RC-DOMAIN-NAMESPACE | OD-003 | Global uniqueness | P4-S1 | Concurrent claim test | DB constraint test | CERTIFIED |
| EMI-SEC-006 | RC-SUPPRESSION-PARTIAL | OD-007 | All-email-class suppression | P5-S5 | Complaint + hard bounce paths | Webhook tests | CERTIFIED |
| EMI-SEC-007 | — | OD-009 | Webhook signature dev/prod | P5-S3 | Invalid signature rejected | Unit test | TESTED |
| EMI-SEC-008 | — | OD-010 | Notification render safety | P5-S2 | No raw i18n keys in body | Notification integration | TESTED |
| EMI-SEC-009 | — | OD-009 | Single backend key | P3-S6, P7 | MA-05; no FE credential ops | Security scan | CERTIFIED |
| EMI-SEC-010 | — | OD-006 | App vs provider limits | P6-S4, P6-S5 | Quota reserve under load | Concurrency test | CERTIFIED |

## Owner decision coverage (traceability summary)

All **EMI-OD-001 … EMI-OD-010** map to at least one row above and to phases in [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) §4.