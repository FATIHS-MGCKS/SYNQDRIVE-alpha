# PRS — field mapping matrix

Maps **Owner historical research (XLSX contract)** → **current product** → **proposed P1 disposition**.

**Spreadsheet helpers** (`_ohne_web`, `_mit_web`, …): **not** independent business authorities — recreate as derived analytics at import time if needed.

**Legend — semantic compatibility:** `FULL` | `PARTIAL` | `NONE` | `DERIVED_ONLY`  
**Data-loss risk:** `NONE` | `LOW` | `MEDIUM` | `HIGH` | `CRITICAL`  
**Finding refs:** [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md)

## Proposed CSV v1 columns (audit synthetic template)

See [fixtures/synthetic-template-headers.csv](fixtures/synthetic-template-headers.csv) — snake_case, UTF-8, comma-delimited, no BOM required for P1 decision.

## Business fields (27)

| Historical source field | Existing CSV field (product) | Frontend representation | API / DTO field | Database field | Type | Validation | Nullable | Compatibility | Loss risk | Finding | Proposed disposition |
|-------------------------|------------------------------|-------------------------|-----------------|----------------|------|------------|----------|---------------|-----------|---------|----------------------|
| ID | — | — | — | `id` (uuid) | UUID | server-generated | no | PARTIAL | MEDIUM | PRS-F-009 | Server-generated; optional `external_research_id` column |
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
| Instagram | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | `social_links` JSON |
| Facebook | — | — | — | — | — | — | — | NONE | MEDIUM | PRS-F-009 | `social_links` JSON |
| Anzahl Fahrzeuge | `fleet_est` (preview) | `fleetSizeEstimate` | `fleetSizeEstimate` | `fleet_size_estimate` | int | UI parseInt | yes | PARTIAL | HIGH | PRS-F-009 | Split **confirmed** vs **estimated** fleet |
| Fuhrparkstatus | — | — | — | — | — | — | — | NONE | HIGH | PRS-F-009 | Enum `fleet_status` |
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