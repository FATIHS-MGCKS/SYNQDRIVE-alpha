# P0B Ruptela compatibility deep research (feasibility)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-18 |
| **Policy** | Public sources only; no authentication bypass; **no** inference of DIMO API signal availability from Ruptela hardware rows |

## Sources inspected

| Source | URL / path | Outcome |
|--------|------------|---------|
| Supported Vehicle List (HTML) | https://vehicles.ruptela.com/vehicles | Paginated table; columns Brand, Model, Year, DTC/Parameters/Hardware, **HW**, **SW** |
| P0 public fetch | Same | Representative row set captured in P0 audit prose; P0B confirms structure only |
| Repo RESEARCH gates | `RUPTELA_*` in `research/FINDINGS_REGISTRY.md` | Unauthorized bulk import prohibited |
| DIMO hardware identity | DIMO device taxa (R1/R9) in repo integrations | **Separate axis** from Ruptela HW codes |

## Supported Vehicle List structure

| Element | Observed pattern |
|---------|------------------|
| Layout | Search + multi-column table |
| Row grain | Brand + model variant + year + feature flags + HW/SW identifiers |
| Pagination | Present (exact API not reverse-engineered in P0B) |
| Vehicle detail | Linked model pages implied; P0B did not crawl entire SVL |

## CAN/OBD parameter tables

| Finding | Detail |
|---------|--------|
| Public depth | Marketing/help and SVL flag columns; **no** full parameter catalog downloaded |
| Export | No documented unauthenticated CSV/JSON bulk API in P0B research |
| Feasibility | **Manual or authorized partner export** likely; **autonomous scrape** = policy risk |

## Hardware / firmware compatibility

| Topic | Assessment |
|-------|------------|
| Ruptela HW/SW columns | Useful for **telematics device** qualification |
| DIMO R1/R9 mapping | Requires **explicit crosswalk** (Owner-approved); not derivable from SVL alone |
| One-provider-per-vehicle | Ruptela catalog does **not** replace DIMO `availableSignals` or FSD evidence |

## Reproducible extraction assessment

| Method | Feasibility | P0B performed |
|--------|-------------|---------------|
| HTML paginated read (low rate) | MEDIUM — reproducible with stable ToS | Sample only (P0) |
| Authenticated partner portal | HIGH (if entitled) | Not attempted |
| Dim→Ruptela signal inference | **REJECTED** | N/A |

**Representative evidence:** Audi A1/A3/A4/A5/A6/A7/A8 rows with `HW: Ruptela-72`, `SW: 2021.2` (P0 fetch) — proves **device qualification metadata**, not DIMO GraphQL signal names.

## P0B verdict

```
P0B_RUPTELA_FEASIBILITY=PARTIAL_PUBLIC_HTML_ONLY
BLOCKER_FOR_BULK_MATRIX=YES_WITHOUT_AUTHORIZED_EXPORT
DIMO_SIGNAL_INFERENCE_FROM_RUPTELA=FORBIDDEN
```