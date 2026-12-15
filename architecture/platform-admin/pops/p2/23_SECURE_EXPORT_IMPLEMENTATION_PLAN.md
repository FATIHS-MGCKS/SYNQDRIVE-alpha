# POPS-P2 — Secure export implementation plan (OD-15)

**Subphase:** POPS-P9.4  
**Owner binding:** OD-15 (three export profiles: management PDF, internal technical, external support).

## Export profiles

| Profile | Permission slug | MFA | Content scope | Format |
|---------|-----------------|-----|---------------|--------|
| Management report | `master.platform.ops.export.management` | Step-up | T0–T1 summaries, redacted incident list | PDF |
| Internal technical | `master.platform.ops.export.internal` | Step-up | T1–T2 diagnostics snapshots, filtered logs metadata | PDF + CSV bundle |
| External support | `master.platform.ops.export.external` | Step-up | T0 only; explicit PII scrub | PDF |

## Pipeline

1. **Authorize** — compose required read permissions + export slug; deny if any underlying read missing (fail-closed).
2. **Assemble** — server-side aggregation from incident read APIs + diagnostic orchestrator (no client-side secret assembly).
3. **Redact** — apply `22_SECURITY_AND_REDACTION_PLAN.md` tier rules; T3 never exported.
4. **Sign** — embed `exportId`, `generatedAt`, `operatorId`, `orgId` in PDF metadata.
5. **Audit** — `export.requested`, `export.completed`, `export.denied` events.

## Frontend

- Export dialog on Incidents and Overview tabs; disabled states when permission or step-up missing.
- Nine-locale labels and error strings (`39_`).

## Tests

- Negative: export without `incidents.active.read` → 403.
- Positive: golden PDF hash on fixture org (non-production seed).
- Regression: OD-15 profile matrix unit tests.

## Dependencies

- POPS-P6.1/P6.3 read APIs populated.
- IAM catalog from POPS-P3.3 implemented before production enable.