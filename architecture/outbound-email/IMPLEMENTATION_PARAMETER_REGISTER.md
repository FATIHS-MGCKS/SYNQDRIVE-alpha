# EMI — Implementation parameter register (P2)

Supersedes narrative in [`P2_IMPLEMENTATION_PARAMETERS.md`](P2_IMPLEMENTATION_PARAMETERS.md) for plan execution. **Class:** **A** Coordinator technical · **B** Owner/commercial · **C** From authority/code · **P** Provider-imposed.

## Approved / binding

| Parameter | Value | Source |
|-----------|-------|--------|
| Initial provider plan | Resend Free | EMI-OD-003 |
| Initial add-on price | EUR 0.00 | EMI-OD-005 |
| Transactional scope only | No marketing dispatch | EMI-OD-010 |
| Credential model | Single `RESEND_API_KEY` backend-only | EMI-OD-009 |
| Org email canonical route | CC → Channels → Email | EMI-OD-008, contracts |
| Master EMC route | Integrations → Email → Resend | EMI-OD-008 |

## Proposed (not Owner-approved identifiers)

| Parameter | Proposed | Collision review | Status |
|-----------|----------|------------------|--------|
| Add-on display name | Custom Domain Email | N/A | **B** pending |
| Product SKU / catalog code | `CUSTOM_DOMAIN_EMAIL` | `ProductSlug` enum is **RENTAL/FLEET/VYMOD** only — email add-on is **not** a `ProductSlug`; must use **product feature / add-on** pattern via Billing (no new slug in enum without catalog Owner) | **B** pending |
| Feature slug | `custom-domain-email` | Grep: no existing feature slug collision in seeds reviewed P2; confirm in Billing PR | **B** pending |

## Technical defaults (Coordinator — class A)

| Parameter | Proposed default | Rationale |
|-----------|------------------|-----------|
| Resend team daily send cap | 100/day (enforced aggregate) | Provider Free tier per OD-006 |
| Resend team monthly cap | 3000/month | Documented Free tier |
| Per-org daily default | TBD at P6-S4 from traffic sample | No Owner UI example treated as binding |
| Per-org monthly default | TBD at P6-S4 | Same |
| IAM + platform reserved pool | min 15% of daily cap reserved | Security mail must not starve (OD-006) |
| Feature flag legacy redirect | `ORG_EMAIL_CC_CANONICAL` | `UI_CONSOLIDATION_AND_MIGRATION_CONTRACT.md` |
| Quota enforce flag | `EMI_QUOTA_ENFORCE` | Kill-switch for rollback |
| Signature write mode | `EMI_SIGNATURE_CANONICAL_WRITE_ONLY` | Migration plan |
| Fail-closed policy | Default **on** in production paths | OD-004 |

## Owner-controlled operational (B)

| Parameter | Notes |
|-----------|-------|
| Future paid price / Stripe price id | OD-005 explicit approval per change |
| Resend Pro / paid plan | OD-003, OD-006 |
| Approved SKU + feature slug strings | Blocks P6-S1 |
| Production deploy SHA | DSRG |
| Real customer test domain list | PV-G2 |

## Provider-dependent unknowns (P)

| Parameter | Notes |
|-----------|-------|
| Exact Resend API rate limits per endpoint | Reconcile in P6-S5 |
| Recipient-level billing if API unsupported | Hybrid metering falls back to send count only |

## Unresolved commercial parameters (Owner admission package)

1. Final **add-on product identifier** (non–ProductSlug) and **feature slug** string.  
2. **Initial per-org quota numbers** for GA (defaults above are implementation starting points only).  
3. **Paid conversion** policy — explicitly none automatic per OD-005; future price change date undefined.

**TECHNICAL_PARAMETERS_RESOLVED:** class A defaults documented.  
**OWNER_PARAMETERS_PENDING:** identifiers in § Proposed + operational §.