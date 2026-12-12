# PRS — guided customer conversion contract

**Owner:** PRS-OD-007

## Orchestration pattern (saga)

1. **Initiate** — MA user with `prospects.convert`; MFA step-up if policy requires.
2. **Detect existing org** — query Organizations authority APIs (legal name, domain, tax id) — **no direct Prisma bypass**.
3. **Branch** — link existing vs create new (Organizations service owns create).
4. **Map fields** — company data from prospect research snapshot + required org fields checklist.
5. **Product assignment** — Product Catalog authority (explicit SKUs; no implicit subscription).
6. **Commercial onboarding** — Billing authority (separate confirmation; no auto-charge).
7. **Invitation** — Users & Invites authority.
8. **Finalize** — set `CONVERTED` + `convertedOrgId`; immutable `ProspectConversionAttempt` record.

## Semantics

| Term | Meaning |
|------|---------|
| CONVERTED (lifecycle) | Durable org linkage established |
| Commercially active | Billing state — separate module |
| Subscription live | Billing/Catalog — not implied by CONVERTED |

## Idempotency

- `conversionIdempotencyKey` prevents duplicate orgs on retry.
- Partial failure: attempt state `FAILED` with recoverable step pointer.

## Organizations duplicate-detection dependency

**Authority:** `architecture/organizations/` · `OrganizationsService` · Master Admin routes `/admin/organizations`.

| Need | Current repository | Gap |
|------|-------------------|-----|
| Pre-create duplicate check | `OrganizationsService` supports `search` on list (`organizations.controller.ts` query `search`) — **fuzzy** `companyName contains` | No dedicated deterministic duplicate API (taxId/domain tuple); conversion orchestration must define match thresholds |
| Org creation | `createWithAdmin` transaction | **Must use** — no Prisma bypass |
| Tax ID / domain | Fields on org profile | Matcher rules in P7 implementation |

**Classification:** **EXTERNAL_DEPENDENCY** — coordinated P2 PR with Organizations authority (read-only contract extension); conversion steps 2–3 **blocked** until API contract admitted. Other PRS phases (P3–P6) may proceed independently where safe.