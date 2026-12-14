# CBE P0 — Authority map

## Canonical billing authority

| Authority | Registry status | Path | Mandatory entries (partial) |
|-----------|-----------------|------|-----------------------------|
| **Billing (SynqDrive SaaS)** | `AUDIT_IN_PROGRESS` | `architecture/billing-saas/` | `README.md`, `AUDIT_MANIFEST.md`, `contracts/*`, P1–P7 change records, evidence index |
| **Missing promotion artifacts** | — | — | No `CURRENT_STATE.md`; no detailed registry § for Billing |

## Adjacent authorities (commercial billing touchpoints)

| Module | Status | Relationship to billing |
|--------|--------|---------------------------|
| **Products (platform catalog)** | `AUDIT_IN_PROGRESS` | `OrganizationProduct` operational entitlements; assign UI |
| **Users & Invites** | `AUDIT_IN_PROGRESS` | `MASTER_BILLING` delegate + MFA; not subscription SSOT |
| **Organizations & Tenancy** | `AUDIT_IN_PROGRESS` | Tenant root; not subscription SSOT |
| **Master Admin UI/UX** | `AUDIT_IN_PROGRESS` | Shell for `/master` billing views |
| **Platform Admin** | `AUDIT_IN_PROGRESS` | KPI **consumer**; does not own billing mutations |
| **Invoices** | `NOT_STARTED` | Rental `OrgInvoice` — **not** SaaS `BillingInvoice` |
| **Payments (Rental)** | `NOT_STARTED` | Stripe Connect collections |
| **Voice Assistant Platform** | `AUDIT_IN_PROGRESS` | `voice-billing` addon ledger |
| **Internationalization** | `AUDIT_IN_PROGRESS` | 9-locale obligation for billing UI copy |

## Source-of-truth contracts (binding)

Primary: `architecture/billing-saas/contracts/P1_TARGET_ARCHITECTURE_CONTRACT.md` and phase-specific contracts (price lifecycle, subscription assign, Stripe sync, parity).

**Non-competition:** Admitted `BILLING_P3_P7` plan explicitly forbids competing authorities for P3–P7 execution.

## Conflicts recorded (not resolved in P0)

| Conflict | Resolution pointer |
|----------|-------------------|
| WBI matrix vs registry lifecycle | Registry + `billing-saas` win; WBI row **DEPRECATED** until amended |
| `docs/billing/*` vs `billing-saas/contracts` | P1 reconciliation; docs remain **LEGACY** |
| Entitlements: catalog vs billing resolver | P6C — **two planes** until migration per `entitlement-migration.registry.ts` |
| KPI port normative SHA vs `main` gate | Amendment disposition docs — **HOLD** until aligned |