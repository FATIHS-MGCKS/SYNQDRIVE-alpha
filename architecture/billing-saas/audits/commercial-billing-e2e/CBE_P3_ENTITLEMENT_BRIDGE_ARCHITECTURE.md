# CBE-P3 — Entitlement Bridge and conditional product activation

**Decisions:** OD-001 (Bridge), OD-002 (conditional activation)

## Entitlement Bridge Service

**Role:** Single **canonical productive-access decision** function — not a persistent third entitlement store.

### Inputs (read-only)

- `OrganizationProduct` rows (assignment, product sku, ops status)
- `BillingSubscription` + status, cancel schedule, discount classification
- Product activation flags (productive vs prepared)
- Administrative suspension records
- Authorized free-license grants (audit-backed)
- Dunning/grace state (**OPD-01 approved**: 14-day grace; auditable anchor; consumed by Bridge)
- Free-license exception grants (**OPD-02 approved**; distinct from 100% discount contract)
- Trial/special-condition markers

### Outputs

- `ProductiveAccessDecision`: ALLOW | DENY | LIMITED (with reason codes for UI + audit)
- Optional cache key + TTL for guards (invalidate on lifecycle, assign, suspension events)

### Integration points

- **Replace/adjacent** direct guard logic that inferred access from billing OR product alone.
- `ProductLicenseGuard` and rental route guards **must call Bridge** (server-side).
- `BillingEntitlementResolver` becomes a **facade** or merges into Bridge for billing-aware reads.
- No Stripe calls inside Bridge.

## Conditional product activation (OD-002)

| State | Admin assign | Productive access |
|-------|--------------|-------------------|
| Prepared / draft contract | Allowed | **DENY** unless free-license auth |
| Active commercial contract (incl. 100% discount) | Allowed | **ALLOW** per Bridge |
| Scheduled cancel | Allowed | **ALLOW** until period end |
| Terminal cancel | Assign may remain for ops | **DENY** contract-derived access |
| Suspension | — | **DENY** overrides grants |
| Payment failed (in grace) | — | **ALLOW** productive access during 14-day grace (OPD-01); suspend day 14 unless other suspension |

### Migration strategy (design only)

1. Introduce Bridge behind feature flag **design** (no activation in P3).
2. Dual-read compare mode in implementation phase.
3. Cutover guards to Bridge; deprecate conflicting checks documented in SUB-F-001–003.

## Safety

- **Unauthorized access:** Default DENY when Bridge inputs incomplete.
- **Wrongful lockout:** Explicit reason codes; MA override paths only via audited suspension/free-license flows.