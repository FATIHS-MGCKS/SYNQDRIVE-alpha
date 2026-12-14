# CBE P0 — Historical findings register

Findings are **not** closed because a related PR merged. Allocated for **revalidation** in STI and/or SUB deep audits.

| ID | Finding | Source | Merge / status | Revalidation owner |
|----|---------|--------|----------------|------------------|
| **HF-001** | P1R production **EXPOSURE_FOUND**; tier→flat Stripe price anomaly | `P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md` | Baseline frozen | **STI** |
| **HF-002** | Lifecycle + sync **dead-letter** deliveries (count 3) | P1R | Sanitized | **STI** |
| **HF-003** | Publish 500 / PG 23506 incident | `PRICE_VERSION_PUBLISH_500_2026-11-27.md` | PR #2543 regression CI | **EXISTING_PRICEBOOK** |
| **HF-004** | Operational vs commercial entitlement **dual path** (intentional divergence) | P6C policy 2026-11-22 | Policy record | **SUB** |
| **HF-005** | P7 dev certification complete; **deploy not authorized** | `BILLING_P7_RELEASE_READY_ATTESTATION_2026-12-11.md` | #2628 merged | **SUB** + **STI** |
| **HF-006** | Open 2B.10 production readiness **NO-GO** (unrestricted) | Draft PR **#974** | Not merged | **SUB** |
| **HF-007** | Open 2B.1 SoT / 2B.5 reconciliation / 2B.7 guards drafts | PRs **#966, #969, #971** | Not merged | **SUB** / **STI** |
| **HF-008** | KPI port **DTO drift** (security/financial reviews 2026-12-13/14) | `plans/evidence/BILLING_DASHBOARD_KPI_*` | Amendment **PENDING_EFFECTIVE** | **EXISTING_KPI** |
| **HF-009** | Registry row stale vs P3–P7 ledger | `SYNQDRIVE_RENTAL_ARCHITECTURE.md` header 2026-12-08 | Registry validator still passes | **OTHER_EXISTING_AUTHORITY** |
| **HF-010** | WBI matrix claims **AUTHORITY_ACTIVE** for billing/users | `WBI_AUTHORITY_BOUNDARY_MATRIX.md` | Contradicts registry (`AUDIT_IN_PROGRESS`) | **DOCUMENTATION_ONLY** — CBE-INV-0103 closeout; WhatsApp maintainer revalidation optional |
| **HF-011** | Legacy `POST /billing/subscriptions` bypasses command inbox | Code + discovery | Active code | **SUB** |
| **HF-012** | Competing mutation: products assign vs subscription assign | Independent review M1 | Active | **SUB** |
| **HF-013** | Tenant billing e2e gap (Playwright covers MA pricebook only) | D10 discovery | Open | **SUB** |
| **HF-014** | `docs/billing/*` parallel to `architecture/billing-saas` | docs pack | Legacy | **SUB** revalidation (CBE-INV-0075); non-material SSOT drift |

### PR seeds verified

| PR | Role | Current status |
|----|------|----------------|
| #2571 | P3–P7 plan merge | **MERGED** |
| #2573 | Plan admission record | **MERGED** |
| #2628 | P7 integrated certification | **MERGED** |
| #2602 | KPI docs certification | **MERGED** |
| #2701 | KPI final admission prep | **MERGED** |
| #966–#974 | 2B remediation drafts | **OPEN** (not on `main`) |