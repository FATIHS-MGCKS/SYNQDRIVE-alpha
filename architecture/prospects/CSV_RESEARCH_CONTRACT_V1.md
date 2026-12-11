# PRS — CSV research contract v1 (normative draft)

**Contract ID:** `synqdrive.prospects.research-csv`  
**Version:** `1.0.0-draft` (P1 — not production-finalized)  
**Owner basis:** PRS-OD-002; P0 [FIELD_MAPPING_MATRIX.md](FIELD_MAPPING_MATRIX.md)

## Template download

| Property | Value |
|----------|-------|
| Filename | `synqdrive_prospects_research_template_v1.csv` |
| Content | **Header row only** (no example data rows) |
| Version identification | HTTP `Content-Disposition` filename + separate `X-SynqDrive-Contract-Version: 1.0.0-draft` on spec endpoint; **no** version row inside empty template |

## Format

- UTF-8; optional UTF-8 BOM accepted on import; exports UTF-8 without BOM by default.
- Canonical delimiter: comma (`,`). Import MAY accept `;` when `synqdrive_delimiter=semicolon` query on import (documented compatibility).
- RFC4180 quoting; multiline fields allowed when quoted.
- Formula injection: cells beginning with `=`, `+`, `-`, `@` exported with leading `'` or tab-prefix per spreadsheet safety guidance.

## Column inventory (30 data columns)

Machine-readable mirror: [fixtures/research-schema.v1.json](fixtures/research-schema.v1.json)  
Header line: [fixtures/synthetic-template-headers.csv](fixtures/synthetic-template-headers.csv)

| # | Column | Required | Type | Semantics |
|---|--------|----------|------|-----------|
| 1 | `external_research_id` | recommended | string ≤128 | External row key; **not** server UUID |
| 2 | `company_name` | **yes** | string ≤500 | Legal/trade name |
| 3 | `brand_name` | no | string ≤500 | Brand if distinct |
| 4 | `business_type` | **yes** | enum | Maps to `BusinessType` |
| 5 | `business_category` | no | string ≤500 | Verbatim research category |
| 6 | `contact_name` | no | string ≤500 | Primary contact |
| 7 | `email` | no | email/list | `;` separated if multiple |
| 8 | `phone` | no | phone/list | E.164 preferred |
| 9 | `website` | no | URL | |
| 10 | `instagram` | no | URL | |
| 11 | `facebook` | no | URL | |
| 12 | `street` | no | string | |
| 13 | `postal_code` | no | string | Preserve leading zeros |
| 14 | `city` | no | string | |
| 15 | `state_region` | no | string | |
| 16 | `country` | no | ISO 3166-1 alpha-2 | |
| 17 | `fleet_size_estimate` | no | integer ≥0 | Not ad count |
| 18 | `fleet_size_confidence` | no | enum | `confirmed` \| `estimated` \| `unknown` |
| 19 | `fleet_status` | no | string ≤500 | Operational status text |
| 20 | `classified_ads_count` | no | integer ≥0 | Advertisement count |
| 21 | `has_own_website` | no | tri-state | `yes` \| `no` \| `unknown` |
| 22 | `website_has_booking` | no | tri-state | |
| 23 | `external_booking_platform` | no | string | |
| 24 | `booking_system` | no | string | |
| 25 | `synqdrive_potential` | no | enum | `high` \| `medium` \| `low` \| `unknown` |
| 26 | `research_notes` | no | text | **Research-only** — not internal CRM notes |
| 27 | `source_url_1` | no | URL | |
| 28 | `source_url_2` | no | URL | |
| 29 | `source_url_3` | no | URL | |
| 30 | `researched_at` | no | date | `YYYY-MM-DD` |

**Historical coverage:** 27 business fields + additive `country` + splits (`fleet_size_confidence`, etc.) per P0 reconciliation. **8 spreadsheet helper columns** (`_ohne_web`, …): **derived-only** — not in v1 contract.

## Semantic resolutions

| Topic | Rule |
|-------|------|
| External vs canonical ID | Import matches on `external_research_id` within namespace; server assigns UUID |
| Fleet estimate vs ads | Never map `classified_ads_count` → `fleet_size_estimate` |
| Unknown vs absent | Empty cell = unknown on import; `__CLEAR__` token (documented) = intentional clear |
| Research vs CRM notes | `research_notes` only; CRM notes never round-trip in research export |
| CRM-protected columns | Research export **excludes** lifecycle, assignment, eligibility, internal notes, scores |

## Export purposes

1. **Research export** — fields suitable for ChatGPT re-research; minimal PII; no CRM authority fields.
2. **Operational/compliance export** — separate permission; wider column set per [SECURITY_COMPLIANCE_CONTRACT.md](SECURITY_COMPLIANCE_CONTRACT.md).

## Unknown columns

Import: unknown columns → warning + ignore (forward compatibility) unless `strictHeaders=true` (admin tooling).

## Documentation fixtures (synthetic only)

- Valid: [fixtures/examples/research-row-valid.v1.csv](fixtures/examples/research-row-valid.v1.csv)
- Invalid: [fixtures/examples/research-row-invalid.v1.csv](fixtures/examples/research-row-invalid.v1.csv)
- Update: [fixtures/examples/research-row-update.v1.csv](fixtures/examples/research-row-update.v1.csv)

**P1:** No HTTP endpoints implemented.