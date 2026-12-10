# PRS — field mapping matrix

Maps **Owner historical research (XLSX contract)** → **current product** → **proposed P1 disposition**.

**Spreadsheet helpers** (`_ohne_web`, `_mit_web`, …): **not** independent business authorities — recreate as derived analytics at import time if needed.

**Legend — semantic compatibility:** `FULL` | `PARTIAL` | `NONE` | `DERIVED_ONLY`  
**Data-loss risk:** `NONE` | `LOW` | `MEDIUM` | `HIGH` | `CRITICAL`  
**Finding refs:** [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md)

## Proposed CSV draft (P0 — **not finalized**)

See [fixtures/synthetic-template-headers.csv](fixtures/synthetic-template-headers.csv). **P0 audit only:** draft for gap analysis; Owner must approve via **PRS-OD-002** before P1.

### Reconciliation: 27 historical business fields vs first audit draft (26 headers)

The initial P0 draft listed **26** columns and **did not** cover all 27 historical business fields without loss. Reconciliation:

| Issue | Resolution (documented, not implemented) |
|-------|------------------------------------------|
| Missing historical **ID** | Add **`external_research_id`** — spreadsheet row key; **not** the canonical Postgres `prospects.id` (server UUID). |
| Missing **Instagram** / **Facebook** | Add **`instagram`**, **`facebook`** URL columns (or future `social_links` JSON — P1 decision). |
| Missing **Fuhrparkstatus** | Add **`fleet_status`** — operational fleet status text/enum; **not** the same as fleet **count** or **confidence**. |
| **Anzahl Fahrzeuge** single column | **Expanded** into `fleet_size_estimate` + `fleet_size_confidence` (`confirmed` \| `estimated` \| `unknown`) — avoids treating ads or guesses as confirmed fleet. |
| **Kleinanzeigen – Anzeigen online** | **`classified_ads_count`** — integer; **must not** map to `fleet_size_estimate` (PRS-F-009). |
| **Unternehmensart** vs enum | **`business_type`** = mapped `BusinessType` enum; **`business_category`** = optional verbatim / research label when enum mapping loses nuance. |
| **`country`** | Not in historical 27 — **additive** for normalized address (optional column). |

Updated draft header count: **30 columns** = 27 historical fields covered with explicit splits/additions (see fixture). **No silent discard** of historical business columns intended; helper columns `_ohne_web` etc. remain **derived-only** (not imported).

### Semantic distinctions (import contract targets)

| Concept | Column(s) | Rule |
|---------|-----------|------|
| External research ID vs DB ID | `external_research_id` vs server `id` | Import may upsert on external id; never overwrite UUID semantics. |
| Confirmed vs estimated fleet | `fleet_size_estimate` + `fleet_size_confidence` | `confirmed` only when research states certainty; else `estimated` or `unknown`. |
| Fleet status vs size | `fleet_status` vs `fleet_size_*` | Status describes operations (e.g. growing, unknown); not a count. |
| Classified ads vs vehicles | `classified_ads_count` | Advertisement count ≠ fleet size. |
| Business type vs category | `business_type` + `business_category` | Enum for product rules; category preserves source wording. |
| Unknown vs confirmed negative | tri-state website/booking fields | `yes` \| `no` \| `unknown` — unknown **not** stored as `no`. |

## Proposed CSV columns (audit synthetic template)

See [fixtures/synthetic-template-headers.csv](fixtures/synthetic-template-headers.csv) — snake_case, UTF-8, comma-delimited.

## Business fields (27)

| Historical source field | Existing CSV field (product) | Frontend representation | API / DTO field | Database field | Type | Validation | Nullable | Compatibility | Loss risk | Finding | Proposed disposition |
|-------------------------|------------------------------|-------------------------|-----------------|----------------|------|------------|----------|---------------|-----------|---------|----------------------|
| ID | `external_research_id` (draft CSV) | — | — | `id` (uuid) | UUID | server-generated | no | PARTIAL | MEDIUM | PRS-F-009 | **External** research row id in import; DB `id` always server UUID |
| Firmenname | `company_name` (mapping preview only) | `companyName` | `companyName` | `company_name` | string | required in UI | no | FULL | LOW | — | Keep canonical company name |
| Markenname | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `brand_name` optional column or research JSON |
| Adresse | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `street` / `address_line` |
| PLZ | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `postal_code` string (preserve leading zeros) |
| Ort | `city` (preview) | `city` | `city` | `city` | string | none | yes | FULL | LOW | — | Keep |
| Bundesland | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | `state_region` |
| Geschäftsführer / Inhaber | — | partial contact | — | `contact_name` | string | none | yes | PARTIAL | MEDIUM | PRS-F-009 | Map to `contact_name`; clarify multi-contact policy |
| Telefon | `phone` (preview) | `phone` | `phone` | `phone` | string | none | yes | PARTIAL | MEDIUM | PRS-F-009 | Normalize E.164; multi-value → child table or JSON |
| E-Mail | `email` (preview) | `email` | `email` | `email` | string | none | yes | PARTIAL | MEDIUM | — | Validate format; multi-email policy |
| Webseite | — | `website` | `website` | `website` | string | none | yes | PARTIAL | LOW | — | URL normalize |
| Instagram | `instagram` (draft CSV) | — | — | — | URL | none | yes | NONE | MEDIUM | PRS-F-009 | Or merged `social_links` JSON in P1 |
| Facebook | `facebook` (draft CSV) | — | — | — | URL | none | yes | NONE | MEDIUM | PRS-F-009 | Or merged `social_links` JSON in P1 |
| Anzahl Fahrzeuge | `fleet_est` (UI preview fiction) | `fleetSizeEstimate` | `fleetSizeEstimate` | `fleet_size_estimate` | int | UI parseInt | yes | PARTIAL | HIGH | PRS-F-009 | Draft: `fleet_size_estimate` + `fleet_size_confidence` |
| Fuhrparkstatus | `fleet_status` (draft CSV) | — | — | — | text/enum | none | yes | NONE | HIGH | PRS-F-009 | Distinct from count and confidence |
| Hat eigene Webseite? | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | Tri-state `has_own_website` |
| Eigene Webseite mit Buchungsfunktion? | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | Tri-state `website_has_booking` |
| Externe Buchungsplattform | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | Text/enum column |
| Buchungssystem | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | Text column |
| Kleinanzeigen – Anzeigen online | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `classified_ads_count` — **not** fleet size |
| Unternehmensart | `type` (preview) | `businessType` (free text) | `businessType` | `business_type` | `BusinessType` enum | enum | no | PARTIAL | HIGH | PRS-F-007 | Mapping layer DE label → enum |
| SynqDrive-Potenzial | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | `synqdrive_potential` enum |
| Bemerkungen | — | notes[] UI | — | `notes` (single text) | string | none | yes | PARTIAL | MEDIUM | PRS-F-017 | Structured notes table or append log |
| Quelle 1 | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `source_url_1` + provenance block |
| Quelle 2 | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `source_url_2` |
| Quelle 3 | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | `source_url_3` |
| Recherche am | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | `researched_at` date |

## Spreadsheet calculation helpers (8) — disposition

| Historical field | Intended meaning | Store in DB? | Proposed disposition |
|------------------|------------------|--------------|----------------------|
| `_ohne_web` | Filter flag | No | Recompute on import from tri-state website fields |
| `_mit_web` | Filter flag | No | Recompute |
| `_direkt` | Filter flag | No | Recompute |
| `_hoch` | Filter flag | No | Recompute from potential/score |
| `_ads_ohne` | Filter flag | No | Recompute |
| `_ads_web_ohne` | Filter flag | No | Recompute |
| `_ads_web_mit` | Filter flag | No | Recompute |
| `_webstatus_unklar` | Filter flag | No | Recompute |

## UI-only fields (no DB column today)

| Frontend field | Loss risk if integrating API | Disposition |
|----------------|------------------------------|-------------|
| `source` (`Manual`, `CSV Import`, …) | HIGH | `prospect_source` enum |
| `status` (8 UI values) | CRITICAL | PRS-F-006 |
| `assignedTo` | HIGH | assignment FK to platform user |
| `lastContact` | MEDIUM | map `lastContactedAt` |
| `nextAction` | MEDIUM | task integration or drop |
| `tags[]` | MEDIUM | tag table |
| `aiSummary.*` | HIGH | PRS-OD-004 |
| `lat` / `lng` | MEDIUM | geocode job or drop map until real coords |
| `activity[]` | HIGH | activity log module |

## Historical fields mapping coverage (summary)

| Metric | Value |
|--------|------:|
| Business fields with FULL/PARTIAL DB mapping today | 8 / 27 |
| Business fields with NONE | 19 / 27 |
| Helper fields correctly excluded as authorities | 8 / 8 |
| **Estimated import loss if mapping XLSX→current DB without extension** | **CRITICAL** (PRS-F-009) |