# PRS — entity resolution contract

**Owner:** PRS-OD-013

## Canonical company identity

- One `Prospect` per resolved business entity (platform-global).
- Distinct **company**, **brand**, **branch** records linked when Owner rules require; default: brand as attribute, branch as location.

## Normalized identifiers (deterministic)

| Signal | Normalization | Merge weight |
|--------|---------------|--------------|
| Legal name | lowercase, strip legal suffixes (DE/AT/CH), collapse whitespace | medium |
| Domain | registrable domain extract; public suffix list | medium-high (not sole) |
| Phone | E.164 | medium |
| VAT/tax ID | normalized alphanumeric | high when present |
| Address | canonical line + postal + country | low-medium |

**Rules:** spreadsheet `external_research_id` **does not** establish global identity. Shared domain **does not** auto-merge distinct legal entities or branches without review.

## Match outcomes

| Outcome | Action |
|---------|--------|
| `MATCH_UNIQUE` | attach update to prospect |
| `MATCH_AMBIGUOUS` | queue duplicate review UI |
| `NO_MATCH` | create new prospect |
| `BLOCKED_SUPPRESSION` | reject with suppression reason |

## Merge operations

- Manual merge permission required; preserves CRM state, suppression, conversion history.
- AI **cannot** invoke merge.

## Database constraints (proposed)

- Unique `(external_research_namespace, external_research_id)` where namespace configured.
- Partial unique indexes on normalized VAT when present.