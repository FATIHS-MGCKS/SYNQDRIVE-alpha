# EMI — Cross-workstream admission matrix (P2)

Extends [`CROSS_WORKSTREAM_DEPENDENCIES.md`](CROSS_WORKSTREAM_DEPENDENCIES.md). **P2 does not modify** other workstreams.

## Admission gates (implementation)

| Gate ID | Workstream | Canonical authority | EMI paths | Direction | Shared contract | Write reservation | Admission condition | Integration mechanism | Regression |
|---------|------------|---------------------|-----------|-----------|-----------------|-------------------|----------------------|---------------------|
| **G-BILL-01** | Billing + Pricebook | Billing SaaS module | `billing/*`, seeds, Stripe linkage | EMI → Billing | `ENTITLEMENT_AND_BILLING_CONTRACT.md` | EMI-WS-001 | Owner SKU + EUR 0 pricebook row; Billing PR merged first | Catalog/pricebook DI + events | Billing email consumer unchanged semantics |
| **G-CAT-02** | Product Catalog | Platform product catalog | `ProductLicenseGuard`, feature slugs | EMI → Catalog | OD-005 | EMI-WS-002 | No duplicate `ProductSlug` row; feature slug Owner-approved | Guard on domain APIs | Product license tests |
| **G-IAM-03** | Users & IAM | Users/Invites authority | `transactional-mail*`, invite outbox | EMI ↔ IAM | `EMAIL_DISPATCH_CONTRACT.md` | EMI-WS-003 | OD-001; IAM reviews invite/reset PR | Dispatch port injection | IAM auth regression |
| **G-MA-04** | Platform Admin + Master FEUX | Master Admin FEUX | `BillingResendTab`, integrations hub | EMI → MA | `MASTER_ADMIN_UI_CONTRACT.md` | EMI-WS-004, EMI-WS-005 | OD-008; MA-DASH slot reservation | Single route Integrations → Email → Resend | MA navigation E2E |
| **G-CC-05** | Communication Center + Rental FEUX | Org comms architecture | `EmailVersandTab`, CC channels | EMI → CC | `ORGANIZATION_COMMUNICATION_CENTER_CONTRACT.md` | CC channel write scope | Parity checklist signed in P7 | Feature flag + redirect | Rental settings regression |
| **G-PAY-06** | Payments (Rental) | Payments module | `payments/email/*` | EMI extends | OD-002, OD-010 | EMI-WS-006 | Payments admission for template types | Producer registry | Payment resend flows |
| **G-NOT-07** | Notifications v2 | Notifications | `notification-delivery-channels` | EMI policy | OD-010 | EMI-WS-007 | No marketing channel | Template classification | Notification E2E |
| **G-ORG-08** | Organizations | Organizations | `Organization.emailSignature`, contacts | Consume | Signature migration | EMI-WS-008 | Read Reply-To sources | Data migration plan | Org scope tests |
| **G-INV-09** | Invoices / Documents | Documents + Rental | send modals, PDF attach | EMI producers | `EMAIL_DISPATCH_CONTRACT` | Coordinate sends | After P3 dispatch | Producer port | Booking document send |
| **G-PRS-10** | PRS Acquisition | Prospects | — | **Forbidden** | OD-010 | EMI-WS-009 | No prospect bulk in EMI | Separate PRS operation | — |
| **G-WA-11** | WhatsApp Business | Communication channels | CC navigation model | Parallel | Channel pattern | Do not fork CC router | CC coordinator alignment | Shared CC shell | Channel isolation |
| **G-VOICE-12** | Voice / Telephony | Voice MCP | booking send tool | Consumer | Dispatch port | None | After P5 producers | Existing tool contract | Voice booking tests |

## Active write-scope conflicts (P2 snapshot)

| Conflict | Status | Mitigation |
|----------|--------|------------|
| EMI vs MA-DASH integrations hub | **Latent** | Serialize EMC tab merges via G-MA-04 |
| EMI vs Billing pricebook edits | **Latent** | G-BILL-01 single SKU owner = Billing |
| CC Email vs legacy Email Settings | **Planned resolution P7** | `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` |

**ACTIVE_WRITE_SCOPE_CONFLICTS:** none reserved at P2 plan merge time.

## Commercial admission gates

| Item | Owner required | Blocks |
|------|----------------|--------|
| Add-on SKU / feature slug | YES (class B) | P6-S1, P4-S2 |
| Resend paid upgrade | YES | Provider register beyond Free cap |
| Production deploy | YES (DSRG) | P8 production claims |
| Real customer test domain mutations | YES | `PROVIDER_VALIDATION_EXECUTION_PLAN` |