# PRS — CSV research contract v1.1 (normative draft)

**Contract ID:** `synqdrive.prospects.research-csv`  
**Version:** `1.1.0-draft` (supersedes 30-column P0 baseline — **not** production-finalized)  
**Owner basis:** PRS-OD-002  
**Authoritative header (order + names):** [fixtures/research-template-headers.v1.csv](fixtures/research-template-headers.v1.csv) (**46 columns**)  
**Machine-readable row schema:** [fixtures/research-schema.v1.json](fixtures/research-schema.v1.json)  
**Validator:** `bash architecture/prospects/scripts/validate-research-csv-contract.sh`

## Template download

| Property | Value |
|----------|-------|
| Filename | `synqdrive_prospects_research_template_v1.1.csv` |
| Content | Header row only — [fixtures/research-template-headers.v1.csv](fixtures/research-template-headers.v1.csv) |
| Version | Response header `X-SynqDrive-Contract-Version: 1.1.0-draft` (not embedded as data row) |

## Historical semantic preservation

Normalized columns support filtering/scoring; **verbatim** columns preserve historical source phrasing (`*_verbatim`, `synqdrive_potential_verbatim`, `compliance_restriction_notes`).  
**Qualification / legal notes ≠ contact permission** (PRS-OD-009/010).

`business_type` uses Prisma enum **`RENTAL` | `FLEET` | `TAXI` | `LOGISTICS` | `OTHER`** — not `CAR_RENTAL`. German labels map in parser normalization.

### Potential bands (includes historical examples)

`VERY_HIGH`, `HIGH`, `MEDIUM_HIGH`, `MEDIUM`, `MEDIUM_LOW`, `LOW`, `UNKNOWN`, `QUALIFICATION_REQUIRED`, `LEGAL_REVIEW_REQUIRED`, `LEGAL_AND_QUALIFICATION`  
Maps phrases like *Sehr hoch*, *Mittel bis hoch*, *Qualifizierung erforderlich* via `synqdrive_potential_verbatim` + normalization rules (P4 implementation).

### Fleet semantics

Separate: `fleet_count_exact`, `fleet_count_estimate`, bounds, `fleet_count_range_verbatim`, `vehicle_classes_count`, `classified_ads_count`, `advertised_vehicles_count`, `fleet_evidence_confidence`, `fleet_observation_verbatim`.

### Website / booking semantics

`website_exists` (yes/no/unknown) vs `website_operational_status` (ACCESSIBLE, INACCESSIBLE, UNDER_CONSTRUCTION, MAINTENANCE, UNKNOWN).  
Booking: capability vs `booking_accessibility` vs `booking_verification_status` + verbatim fields.

## Parser normalization stage (canonical)

1. UTF-8 decode; optional BOM strip.
2. RFC4180 parse; delimiter auto-detect `,` vs `;` (documented).
3. Header match **exact order optional** — match by name; unknown columns: **warn+ignore** default; `strictHeaders=true` fails (contrasts with JSON Schema `additionalProperties:false` on **known** row object).
4. Map German business labels → `business_type` enum.
5. Map historical potential phrases → `synqdrive_potential_band` when unambiguous; always retain verbatim.
6. Phone normalize E.164 **preserving leading +**; formula-injection cells escaped on export (`\t` prefix or quoted) without destroying `+49...` phones.
7. Empty cell → **UNKNOWN** (no erasure). Clearing → explicit token `__SYNQD_CLEAR__` (import permission + CRM guard).
8. Build row JSON; validate against schema for **known fields only**.

## Empty / unknown / clear / negative

| Input | Import semantics |
|-------|------------------|
| Empty cell | Unknown — **do not** clear admitted snapshot |
| `unknown` enum | Explicit unknown |
| `no` / `yes` | Confirmed negative/positive where tri-state applies |
| `__SYNQD_CLEAR__` | Authorized clear of research-owned field |
| CRM fields in research file | Rejected in preview |

## Round-trip identity

See [DURABLE_RESEARCH_IDENTITY_CONTRACT.md](DURABLE_RESEARCH_IDENTITY_CONTRACT.md) — `export_record_ref` + namespace/id.

## Synthetic fixtures

- [fixtures/examples/research-row-valid.v1.csv](fixtures/examples/research-row-valid.v1.csv)
- [fixtures/examples/research-row-invalid.v1.csv](fixtures/examples/research-row-invalid.v1.csv)
- [fixtures/examples/research-row-update.v1.csv](fixtures/examples/research-row-update.v1.csv)

**P4-001:** `GET /api/v1/admin/prospects/csv/template` implements **Template download** (header row only; `MASTER_PROSPECTS_IMPORT`). Upload/preview/confirm remain future P4 units.