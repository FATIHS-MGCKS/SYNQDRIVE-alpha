# CHANGE_RECORD — PRS-AF-004 organization duplicate-check (2027-01-01)

## BEFORE

- Master Admin org search via `GET /admin/organizations?search=` — non-deterministic `contains` matching.
- No read-only duplicate detection API for conversion pre-check (PRS AF-004 gap).

## WHY

Owner admitted Organizations producer PR (OD-AF-004-01…08) to unblock PRS-P7-S1 duplicate prevention without PRS writes to `organizations/**` in the same change.

## CHANGE

- Added `POST /api/v1/admin/organizations/duplicate-check` (read-only).
- Organizations-local normalization (Option A) with golden-vector parity tests vs `prospects-entity-resolution-normalize.ts` (no shared module; no `prospects/**` edits).
- Matching outcomes `MATCH_UNIQUE` | `MATCH_AMBIGUOUS` | `NO_MATCH`; legal-name-only and domain-only never yield `MATCH_UNIQUE`.
- Phase A: no Prisma migration; candidates `ACTIVE` + `SUSPENDED`; `ARCHIVED` excluded.
- Structured audit log for duplicate checks.

## VALIDATION

```bash
cd backend && npm test -- --runInBand organizations-duplicate-check
cd backend && npm test -- --runInBand organizations-entity-resolution-normalize.golden-parity
```

Postgres (opt-in): `ORG_DUPLICATE_CHECK_PG=1` + disposable `synqdrive_org_duplicate_check_af004` database.

## NON-EFFECTS

- No prospect convert saga; `POST /admin/prospects/:id/convert` unchanged (`501`).
- No Stripe, outbound, deploy, or workflow/package.json changes.

## EVIDENCE

[`evidence/AF004_IMPLEMENTATION_EVIDENCE.md`](evidence/AF004_IMPLEMENTATION_EVIDENCE.md)