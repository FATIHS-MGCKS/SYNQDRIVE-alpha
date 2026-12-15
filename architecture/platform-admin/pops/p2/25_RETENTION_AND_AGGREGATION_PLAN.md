# POPS-P2 — Retention and aggregation plan (OD-12)

**Subphases:** POPS-P10.1 (retention worker), POPS-P10.2 (diagnostic expiry), POPS-P10.3 (statistics).

## Retention tiers

| Tier | Entity | Hot | Warm | Archive | Delete |
|------|--------|-----|------|---------|--------|
| R1 | Incident core + lifecycle events | 24 mo | 36 mo | 7 y | Anonymize IDs only after legal hold check |
| R2 | Diagnostic snapshots | 90 d | — | — | Purge |
| R3 | Investigation notes (OD-16) | 12 mo | — | — | Purge |
| R4 | Export artifacts | 30 d | — | — | Purge blob |

Worker: scheduled Nest job in POPS-P10.1; **expand-only** schema in POPS-P4.

## Anonymized statistics (POPS-P10.3)

- Nightly rollups: incident counts by category, MTTR histograms — no tenant-identifiable fields in rollup tables.
- Used for Master Dashboard trend chips post-cutover (POPS-P11.1).

## Compliance hooks

- GDPR erasure requests propagate to incident PII fields per `ENGINEERING_COMPLIANCE_STANDARD.md` — manual legal workflow outside POPS automation.
- Retention configuration stored as platform settings readable only by `MASTER_ADMIN` until OD-14 slugs land.

## Tests

- Time-travel unit tests with injected clock.
- Verify retention does not break bilateral KPI fixtures (Billing synthetic org).

## Dependencies

- POPS-P4 persistence tables.
- POPS-P8.3 audit event stream for tier boundaries.