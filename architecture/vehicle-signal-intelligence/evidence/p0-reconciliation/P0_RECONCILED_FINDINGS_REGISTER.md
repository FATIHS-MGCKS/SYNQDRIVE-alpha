# P0 reconciled findings register

| ID | Severity | Conf | Finding | P0/P0B/counter | Reconciled status |
|----|----------|------|---------|----------------|-------------------|
| R-001 | HIGH | CONFIRMED | **0 native FSD signals OBSERVED** on production; 4 OBSERVED rows = synthetic fingerprint only | P0 misread; counter ADV-001 | **CORRECTED** — see `P0_HISTORICAL_EVIDENCE_ATTRIBUTION.md` |
| R-002 | MED | CONFIRMED | **21** canonical VSI keys (not 22) | P0 wrong; P0B fixed | **CORRECTED** |
| R-003 | LOW | CONFIRMED | **32** snapshot GraphQL fields; **15** HF fields | P0B; counter verified query files | **CONFIRMED** |
| R-004 | MED | CONFIRMED | License plate: DTO **`license`** from DB **`licensePlate`**; UI reads **`licensePlate`** | P0B mechanism right; prose wrong | **CORRECTED** — `vehicles.service.ts:1075`, `VsiMasterIntelligenceView.tsx:164-166` |
| R-005 | MED | CONFIRMED | Master VSI **7 tabs**; Owner target **2** (VSI+VSN) | P0/P0B | **CONFIRMED** — design debt |
| R-006 | MED | PARTIAL | Tab chrome uses `t('master.intelligence.vsi.tabs.*')` in **9** locale files; legacy `master.intelligence.*` has **subset** — v2 bundles supplement | P0B overstated “hardcoded English” | **CORRECTED** — not English-only; full key parity across 9 locales **not re-audited key-by-key in reconciliation** |
| R-007 | HIGH | CONFIRMED | **67** native union statically traced; **9** names zero backend hits (mostly OBD prod-FSD-only) | New in reconciliation | **NEW** — `P0_RECONCILIATION_CONSUMER_TRACE.json` |
| R-008 | HIGH | CONFIRMED | Domain modules **bypass VSI** for DIMO natives | P0 implied; reconciliation proven | **CONFIRMED** |
| R-009 | HIGH | CONFIRMED | CH production row counts **not collected** (`clickhouse-client` absent) | P0B blocker | **UNCHANGED** |
| R-010 | HIGH | CONFIRMED | Fleet `availableSignals` union **not** executed | P0B | **UNCHANGED** |
| R-011 | HIGH | CONFIRMED | HM Airtable matrix **not imported** | P0B | **UNCHANGED** — `P0_HM_SOURCE_REQUIREMENTS.md` |
| R-012 | MED | CONFIRMED | DB enforces active link uniqueness **per scope**; multi-type bindings **legacy only** | HM alignment | **RECONCILED** — target = HM-OWN-04 exclusive telemetry; see `P0_HM_ARCHITECTURE_ALIGNMENT.md` |
| R-016 | HIGH | CONFIRMED | Prior P0 left “multi-binding” as open Owner semantic | HM alignment | **CLOSED** — HM-OWN-04/10/11 admitted; no reopen |
| R-017 | MED | CONFIRMED | HM-P4 normalization contracts on `main` must be reused by VSN | HM alignment | **NEW** — handoff table in `P0_HM_ARCHITECTURE_ALIGNMENT.md` |
| R-013 | HIGH | CONFIRMED | Production deploy **lags** `main` / HM-P4 | P0 | **CONFIRMED** — re-SSH not required |
| R-014 | MED | CONFIRMED | Ruptela = hardware qualification only | P0B | **CONFIRMED** |
| R-015 | INFO | CONFIRMED | FSD attribution: **4 runs × 4 vehicles × 4 links** with 27–32 signals each | New SQL | **NEW** |

## Incorrect findings retired

| Retired claim | Replacement |
|---------------|-------------|
| 22 canonical keys | 21 |
| ~10 HF fields | 15 |
| OBSERVED 4 = observed telemetry | OBSERVED 4 = synthetic fingerprint rows |
| P0B UI label template with parentheses | Actual `make · model · licensePlate` join |
| P0B “DB column license” | DB column `licensePlate`; DTO field `license` |
| P0B UI “hardcoded English” for tabs | i18n keys used; completeness not fully verified |