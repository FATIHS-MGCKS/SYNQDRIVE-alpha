# EMI — Owner parameter policy (admission record)

**Authority:** Owner operation `SYNQDRIVE_EMI_MASTER_PLAN_FINAL_OWNER_ADMISSION` (2026-12-12, Europe/Berlin).  
**Effective:** After Owner merge of the Owner Plan Admission PR (this document).  
**Does not amend** the immutable P2 plan bundle (`evidence/ADMITTED_PLAN_INTEGRITY_MANIFEST.sha256`).

## Product and billing

| Parameter | Owner-approved value |
|-----------|----------------------|
| Add-on display name | **Custom Domain Email** |
| Preferred add-on SKU | **CUSTOM_DOMAIN_EMAIL** |
| Preferred feature slug | **custom-domain-email** |
| Initial customer price | **EUR 0.00** |
| Automatic paid conversion | **FORBIDDEN** |
| Automatic overage charges | **FORBIDDEN** |

**Coordinator delegation:** Reconcile SKU and feature slug with existing Product Catalog / Pricebook / Billing naming. Reuse equivalent canonical identifiers if they already exist; document rationale if preferred identifiers are adjusted. No duplicate catalog entries; no parallel commercial authority.

**SKU resolution (at admission):** No existing `custom-domain-email` feature slug or `CUSTOM_DOMAIN_EMAIL` add-on row found in repository seeds (P2 grep). Implementation **P6-S1** creates rows via **G-BILL-01** using preferred identifiers unless Billing discovers equivalents.

## Provider

| Parameter | Value |
|-----------|-------|
| Initial Resend plan | **FREE** |
| `RESEND_API_KEY` | **RETAIN** (single team key) |
| Credential management | **Backend and deployment only** |
| Additional API keys | **NOT required** |
| API key management UI | **FORBIDDEN** |
| Automatic provider upgrade | **FORBIDDEN** |

## Usage and quotas

| Policy | Value |
|--------|-------|
| Technical defaults (dev / CI / non-prod) | **Coordinator authorized** within provider limits and OD-006 IAM/platform reserve |
| GA customer quota numbers | **Owner approval pending** before customer activation |
| Block unrelated phases for GA quotas | **NO** |

## Provider validation gates

| Gate | Authorization |
|------|----------------|
| **PV-G0** | **AUTHORIZED** within certified plan (mock/sim/non-mutating) |
| **PV-G1** | **Owner approval required** (live sandbox domains / sends per plan) |
| **PV-G2** | **Owner approval required** (customer-controlled production validation) |

## Autonomous execution (post admission PR merge)

| Capability | After admission PR merge |
|------------|--------------------------|
| EMI-P3 … EMI-P8 implementation | **YES** (per admitted plan + DAG) |
| Autonomous implementation PR merge | **YES** (when §7 conditions met + MOI/Coordinator rules) |
| Model escalation | **YES** where governance allows |
| Production deploy | **NO** |
| Paid provider upgrade | **NO** |
| Live provider mutations | **NO** (without PV-G1/G2) |