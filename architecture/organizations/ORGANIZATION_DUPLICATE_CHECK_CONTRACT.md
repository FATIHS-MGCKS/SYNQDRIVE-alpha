# Organization duplicate-check API contract (PRS-AF-004)

| Field | Value |
|-------|-------|
| **Status** | IMPLEMENTED (Phase A — read-only, no schema migration) |
| **Route** | `POST /api/v1/admin/organizations/duplicate-check` |
| **RBAC** | `MASTER_ADMIN` + `@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_ORGANIZATION)` |
| **Owner admission** | OD-AF-004-01…08 (`PRS_AF_004_ORG_PRODUCER_ADMISSION_t57u`) |
| **Base** | `main@630a764f6f9c171995856f6981d33fa3be06cffd` |

## Semantics

- **Read-only:** MUST NOT insert or update `Organization`, memberships, billing, or invoke `createWithAdmin`.
- **Idempotency:** Safe to repeat; optional `Idempotency-Key` header is audit metadata only (no server-side mutation).
- **Ambiguity:** `MATCH_AMBIGUOUS` requires manual Master Admin resolution — never auto-merge, link, or create.

## Request body

| Field | Type | Notes |
|-------|------|--------|
| `legalCompanyName` | string? | Primary legal name |
| `companyName` | string? | Display name fallback for normalization |
| `websiteUrl` | string? | Registrable domain |
| `email` | string? | Domain signal when website absent |
| `phone` | string? | E.164 normalization |
| `vatId` | string? | EU VAT / tax identifier |
| `taxId` | string? | Secondary tax id |
| `country` | string? | ISO hint for phone/VAT |
| `address` | object? | `{ street, postalCode, city, country }` |
| `excludeOrganizationId` | uuid? | Saga retry — exclude self |

## Outcomes

| Outcome | Meaning |
|---------|---------|
| `MATCH_UNIQUE` | Exactly one **strong** candidate organization |
| `MATCH_AMBIGUOUS` | Zero strong with weak collisions, multiple strong, or any legal-name-only / domain-only hit |
| `NO_MATCH` | No candidate above matching thresholds |

## Matching rules (v1)

| Priority | Rule | Band |
|----------|------|------|
| 1 | Normalized **`vatId` field** exact match (non-empty) | strong |
| 2 | Normalized legal name + (domain OR E.164 OR address key) | strong |
| 3 | Registrable domain + legal name | strong |
| 4 | Legal name only | **weak** — never `MATCH_UNIQUE` alone |
| 5 | Domain only without legal name | **weak** — ambiguous |
| 6 | `taxId` / national tax number only | **weak** — never `MATCH_UNIQUE`; does not participate in `vat` strong match |

**Normalization:** `vatIdNormalized` is derived from request/candidate **`vatId` only**. `taxIdNormalized` is derived from request **`taxId`** or candidate **`taxId` / `taxNumber`** — never folded into VAT.

**Prefetch:** Legal-name signals prefetch org rows with non-empty `companyName` so `legalCompanyName=null` rows (canonical `createWithAdmin`) remain scorable.

## Response

```typescript
type OrganizationDuplicateCheckOutcome =
  | 'MATCH_UNIQUE'
  | 'MATCH_AMBIGUOUS'
  | 'NO_MATCH';

interface OrganizationDuplicateCheckResult {
  outcome: OrganizationDuplicateCheckOutcome;
  checkId: string;
  normalized: {
    legalNameNormalized: string | null;
    domainNormalized: string | null;
    phoneE164Normalized: string | null;
    vatIdNormalized: string | null;
    taxIdNormalized: string | null;
    addressNormalized: string | null;
  };
  candidates: Array<{
    organizationId: string;
    companyName: string;
    legalCompanyName: string | null;
    status: string;
    matchKinds: string[];
    scoreBand: 'strong' | 'weak';
  }>;
  prefetchTruncated?: boolean;
}
```

## Candidate set (Phase A)

- **Include:** `ACTIVE`, `SUSPENDED`
- **Exclude:** `ARCHIVED` and `excludeOrganizationId`
- **Prefetch:** recall-safe signal-scoped SQL `contains` (multiple needles per signal: digit groups/spacing for VAT/tax, national phone variants, NFKD/umlaut name tokens + raw request values); fixed internal limit **500** (no env config); **`orderBy: { id: 'asc' }`**; `take = limit + 1` to detect truncation. Matcher normalization runs on loaded rows only.
- **`prefetchTruncated`:** when limit exceeded, response sets `prefetchTruncated: true` and **fail-closed** outcome `MATCH_AMBIGUOUS` (never `NO_MATCH` / never `MATCH_UNIQUE` on truncated prefetch)

## Audit

Structured `organization_duplicate_check` event: `actorUserId`, `checkId`, `outcome`, `candidateOrganizationIds`, optional `idempotencyKey`.

## P7 consumption (out of scope for AF-004 PR)

Prospects conversion saga (`PRS-U-P7-001`) calls this endpoint before `createWithAdmin` or link-existing; convert endpoint remains `501` until P7 gate.