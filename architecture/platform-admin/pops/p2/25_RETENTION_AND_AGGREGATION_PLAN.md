# POPS-P2 — Retention and aggregation plan (OD-12)

**Subphases:** POPS-P10.1 (retention worker), POPS-P10.2 (diagnostic expiry), POPS-P10.3 (statistics).  
**Owner binding:** OD-12 Option C — no unauthorized retention expansion.

## Authoritative retention policy

| Category | Rule |
|----------|------|
| **Active incidents** | **No automatic age-based purge** while lifecycle state is active (open / investigating / acknowledged per FSM). |
| **Resolved incident history** | Retain **12 months** after **final valid resolution**; then eligible for purge/anonymization per worker policy unless legal hold applies. |
| **Diagnostic snapshots** | **Maximum 90 days** after incident resolution; expire earlier when policy or storage tier requires (POPS-P10.2). |
| **Investigation notes (OD-16 B)** | Aligned with resolved-incident window or shorter tier documented in worker config — never longer than resolved core history without Owner amendment. |
| **Anonymized statistical aggregates** | **36 months** rolling retention (POPS-P10.3). |
| **Legal hold** | Explicit controlled exceptions only — manual legal/compliance flag blocks purge for affected records; worker must skip held rows and emit audit events. |

## Explicitly excluded (OD-12)

- **No seven-year default archive** tier for ops incidents.
- **No** 24-month hot / 36-month warm incident storage ladder.
- **No** standing retention bucket for **generated export files** — exports are on-demand (see `23_SECURE_EXPORT_IMPLEMENTATION_PLAN.md`).

## Anonymized statistics (POPS-P10.3)

- Nightly rollups: incident counts by category, MTTR histograms — no tenant-identifiable fields in rollup tables.
- Used for Master Dashboard trend chips post-cutover (POPS-P11.1).

## Compliance hooks

- GDPR erasure requests propagate to incident PII fields per `ENGINEERING_COMPLIANCE_STANDARD.md` — manual legal workflow outside POPS automation.
- Retention configuration stored as platform settings readable only by privileged Master Admin roles until OD-14 slugs land.

## Tests

- Time-travel unit tests: active incident beyond 12 months **not** purged; resolved incident purged only after 12-month window.
- Diagnostic snapshot purged by 90-day rule post-resolution.
- Legal-hold fixture blocks purge.

## Dependencies

- POPS-P4 persistence tables.
- POPS-P8.3 audit event stream for tier boundaries.