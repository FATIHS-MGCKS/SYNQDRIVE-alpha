# PRS-AF-004 — implementation evidence

| Field | Value |
|-------|-------|
| **Workstream** | Organizations & Tenancy |
| **Base SHA** | `630a764f6f9c171995856f6981d33fa3be06cffd` |
| **Owner admission** | `PRS_AF_004_ORG_PRODUCER_ADMISSION_t57u` |

## CG-V1.5 path / tier table

| Tier | Paths |
|------|--------|
| **T0 `IN_SCOPE_PRIMARY`** | `backend/src/modules/organizations/organizations.controller.ts` (route); `dto/organization-duplicate-check.dto.ts`; `organizations-duplicate-check.service.ts`; `organizations-duplicate-check.prefetch.ts`; `organizations-duplicate-check.match.ts`; `organizations-duplicate-check.types.ts`; `utils/organizations-entity-resolution-normalize.ts`; `organizations-duplicate-check.match.spec.ts`; `organizations-duplicate-check.prefetch.spec.ts`; `organizations-duplicate-check.service.spec.ts`; `organizations-duplicate-check.postgres.integration.spec.ts`; `organizations-duplicate-check.http-security.spec.ts`; `utils/organizations-entity-resolution-normalize.golden-parity.spec.ts`; `testing/org-duplicate-check-disposable-postgres-preflight.ts`; `architecture/organizations/ORGANIZATION_DUPLICATE_CHECK_CONTRACT.md` |
| **T1 `SAFE_TECHNICAL_COMPANION`** | `architecture/organizations/CHANGE_RECORD_AF004_2027-01-01.md`; this evidence file; `architecture/organizations/README.md` (pointer); `organizations.module.ts` (provider registration). No `PROGRESS_LEDGER.md` edit — MCE reconcile admission not required. |
| **T2 `PROTECTED_OR_FUNCTIONAL_EXPANSION`** | None |

## Hard-ban attestation

| Ban | Status |
|-----|--------|
| No writes to `backend/src/modules/prospects/**` | PASS |
| No `backend/package.json` / `.github/workflows/**` / guard-manifest changes | PASS |
| `hardcoded-copy-inventory.json` absent from diff | PASS |
| No org create on duplicate-check path (unit assertion) | PASS |

## Supervisor pre-merge prefetch hardening (P4 reservation)

| Item | Value |
|------|--------|
| Env var `ORG_DUPLICATE_CHECK_PREFETCH_LIMIT` | **Removed** — fixed `ORG_DUPLICATE_CHECK_PREFETCH_LIMIT = 500`; test override via `orgDuplicateCheckPrefetchLimitForTests` only |
| Recall-safe prefetch | Spaced VAT, formatted phone, umlaut/diacritic name needles + raw request values in OR clauses |
| P4 token (record only) | `8eef6bf8486f4496b63a70a415b72bc8` |

## Supervisor S-001 prefetch determinism (P4 reservation)

| Item | Value |
|------|--------|
| Finding | S-001 false `NO_MATCH` from unbounded non-null prefetch + arbitrary `take` |
| Fix | Signal-scoped `contains` OR clauses, `orderBy id asc`, `take limit+1`, `prefetchTruncated` fail-closed → `MATCH_AMBIGUOUS` |
| Owner P4 reservation token (record only) | `10e7b8e9ac6547d49ed058a9245f7bdb` |

## Grok 4.7 rr1 remediation (HEAD after `1fce66364`)

| Finding | Fix |
|---------|-----|
| IR-AF004-B-001 | Legal-name prefetch uses `companyName: { not: '' }` so companyName-only orgs score; service + postgres tests |
| IR-AF004-B-002 | `vatIdNormalized` from `vatId` only; separate weak `tax_id` match kind; contract updated |

## Tests

| Suite | Purpose |
|-------|---------|
| `organizations-duplicate-check.match.spec.ts` | Outcome rules incl. weak legal name |
| `organizations-entity-resolution-normalize.golden-parity.spec.ts` | Parity vs prospects normalize |
| `organizations-duplicate-check.service.spec.ts` | No `organization.create` |
| `organizations-duplicate-check.postgres.integration.spec.ts` | VAT UNIQUE, legal AMBIGUOUS, exclude id |
| `organizations-duplicate-check.http-security.spec.ts` | MASTER_ADMIN + MFA metadata |