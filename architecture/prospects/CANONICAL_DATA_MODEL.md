# PRS — canonical data model (target)

**Status:** Normative target — **Prisma M1 (additive tables + CRM extensions)** implemented in **PRS-U-P3-001** (`20261222153000_prs_p3_u001_canonical_prospect_research_models`). Legacy flat `prospects` columns retained until P3-002 backfill + later cutover (M5).

## Entity inventory (proposed)

| Entity | Domain | Purpose |
|--------|--------|---------|
| `Prospect` | CRM root | Platform-global acquisition record; lifecycle; assignment; conversion linkage |
| `ProspectCompanyIdentity` | Research | Normalized legal/trade identity keys (1:1 prospect) |
| `ProspectLocation` | Research | Addresses; geocode fields |
| `ProspectContact` | Research | People & channels (0..n) |
| `ProspectDigitalPresence` | Research | Web/social/booking signals |
| `ProspectFleetProfile` | Research | Size estimate, confidence, status, classified ads |
| `ProspectResearchSnapshot` | Research | Versioned immutable research payload + provenance |
| `ProspectResearchSource` | Research | URLs, retrieved-at, trust tier |
| `ProspectImportBatch` | Ingestion | File/job metadata |
| `ProspectImportRow` | Ingestion | Per-row outcome |
| `ProspectAiResearchJob` | AI | BullMQ-backed Mistral job |
| `ProspectAiResearchResult` | AI | Structured proposal pending admission |
| `ProspectLifecycleTransition` | CRM | Status history |
| `ProspectActivity` | CRM | Calls, emails, demos, notes |
| `ProspectTask` | CRM | Due dates, assignee |
| `ProspectContactEligibility` | CRM | Channel eligibility & objections |
| `ProspectSuppression` | CRM | Minimal lawful suppression |
| `ProspectLeadScore` | CRM | Versioned deterministic score |
| `ProspectConversionAttempt` | CRM | Orchestration state |

## Research vs CRM write authority (summary)

| Field group | Canonical owner | Research may propose | CRM roles may set | Import may set (research export) |
|-------------|-----------------|----------------------|-------------------|----------------------------------|
| Company name, brand, branch | Research snapshot + identity normalization | yes | yes (manual CRM correction) | yes |
| Address, geo | Research | yes | yes | yes |
| Contacts | Research | yes | yes | yes |
| Fleet exact/estimate/bounds/ranges, classes, ads, evidence confidence | Research | yes | limited | yes |
| Potential band, qualification, compliance restriction notes | Research | yes | **no** (legal gates) | yes (observations only) |
| Website existence vs operational status; booking capability vs accessibility vs verification | Research | yes | limited | yes |
| Lifecycle status, assignment | CRM | **no** | yes | **no** |
| Priority (manual) | CRM | **no** | yes | **no** |
| Lead score (deterministic) | CRM (computed) | **no** | system | **no** |
| Contact eligibility | CRM | **no** | yes | **no** |
| Conversion linkage | CRM | **no** | via conversion orchestration | **no** |
| Internal acquisition notes | CRM | separate from `research_notes` | yes | **no** (research export excludes) |

Full matrix: see § Field rules in [CSV_RESEARCH_CONTRACT_V1.md](CSV_RESEARCH_CONTRACT_V1.md) and [IMPORT_SYNCHRONIZATION_CONTRACT.md](IMPORT_SYNCHRONIZATION_CONTRACT.md).

## Migration mapping (current → target)

| Current (`Prospect` model) | Target disposition |
|------------------------------|-------------------|
| Flat columns on `prospects` | Split into relational research + CRM projection |
| `ProspectStatus` enum (6 values) | Expand per [ACQUISITION_LIFECYCLE_CONTRACT.md](ACQUISITION_LIFECYCLE_CONTRACT.md); map legacy values |
| `notes` text | `ProspectActivity` + structured notes |
| `convertedOrgId` | `ProspectConversionAttempt` + immutable history |

## Constraints (proposed)

- Unique: normalized domain + legal identifier tuples subject to entity-resolution policy (not sole merge key).
- `external_research_id` unique per contract namespace (not global business identity).
- Platform-global: no `organizationId` on prospect (PRS-OD-008).

## Audit fields

All mutable CRM entities: `createdAt`, `updatedAt`, `createdByUserId`, `updatedByUserId` (pseudonymized refs per platform audit patterns).

## Transaction boundaries

- Import admission: single transaction per admitted row batch slice.
- AI admission: snapshot insert + projection update atomic.
- Conversion: saga with compensating steps — see [CUSTOMER_CONVERSION_CONTRACT.md](CUSTOMER_CONVERSION_CONTRACT.md).