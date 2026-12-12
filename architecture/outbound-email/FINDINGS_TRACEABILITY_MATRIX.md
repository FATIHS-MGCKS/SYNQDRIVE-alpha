# EMI — Findings Traceability Matrix (P0 → P1)

| Finding ID | P0 summary | Owner decision | Target requirement | Future acceptance |
|------------|------------|----------------|-------------------|-------------------|
| EMI-F-001 | IAM mail not on Resend | OD-001 | `EMAIL_DISPATCH_CONTRACT` IAM path | IAM regression + outbound ledger |
| EMI-F-002 | Invite outbox completes on fallback | OD-001, OD-004 | Truthful IAM states + fail-closed | IAM + invite integration tests |
| EMI-F-003 | No email add-on entitlement | OD-005 | `ENTITLEMENT_AND_BILLING_CONTRACT` | OA-06 |
| EMI-F-004 | Free plan 3-domain cap | OD-003, OD-006 | Domain lifecycle + quotas | Provider matrix V-TEST |
| EMI-F-005 | Silent CUSTOM_DOMAIN fallback | OD-004 | Fail-closed policy | OA-05 |
| EMI-F-006 | No global domain lock | OD-003 | `DOMAIN_LIFECYCLE_CONTRACT` | Backend uniqueness test |
| EMI-F-007 | Partial bounce suppression | OD-007 | `SUPPRESSION_AND_REPUTATION_CONTRACT` | Webhook + retry tests |
| EMI-F-008 | Billing resend tab unwired | OD-008 | `MASTER_ADMIN_UI_CONTRACT` | MA-01–02 |
| EMI-F-009 | Master email UX not 9-locale | OD-008 | EMC i18n | `i18n:check` + MA-08 |
| EMI-F-010 | Payment email types unused | OD-002, OD-010 | Producer registry cleanup | Contract test |
| EMI-F-011 | Env.example gaps | OD-009 | Ops docs (P2) | Config audit |
| EMI-F-012 | Registry NOT_STARTED | P0 fix | Stay `AUDIT_IN_PROGRESS` | No promotion in P1 |
| EMI-F-013 | Flat memo doc | P0 pointer | Authority under `outbound-email/` | N/A |
| EMI-F-014 | Owner test email UNVERIFIED | OD-008 | `PROVIDER_VALIDATION_MATRIX` | V-TEST evidence |

**RC clusters:** see `FINDINGS_REGISTER.md` (`RC-IAM-DUAL-STACK`, `RC-DOMAIN-NAMESPACE`, `RC-SENDER-POLICY`, `RC-SUPPRESSION-PARTIAL`, `RC-PRODUCT-GATE`, `RC-MASTER-UX-FRAGMENT`).

**Org UX split (documented in P0 UX audit, not separate F-ID):** Communication Center read-only vs `EmailVersandTab` → **OD-008** → `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` (OA-01–03).

**Signature dual field (P0 conflict):** `OrgEmailSettings.signatureHtml` canonical; `Organization.emailSignature` legacy fallback → migration in `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` (OA-08).