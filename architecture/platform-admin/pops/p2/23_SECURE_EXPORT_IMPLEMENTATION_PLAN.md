# POPS-P2 — Secure export implementation plan (OD-15)

**Subphase:** POPS-P9.4  
**Owner binding:** OD-15 Option C — three export profiles with mandatory controls below.

## Approved format matrix

| Profile | Formats | Permission slug | Step-up MFA |
|---------|---------|-----------------|-------------|
| **Management** | **PDF only** | `master.platform.ops.export.management` | Required |
| **Internal Technical** | **PDF and CSV** | `master.platform.ops.export.internal` | Required |
| **External Support** | **PDF and CSV** | `master.platform.ops.export.external` | Required |

## Mandatory controls (all profiles)

1. **Underlying permission checks** — export denied unless operator holds required read slugs for every data domain included (fail-closed).
2. **Step-up MFA** — required at export initiation (additive to Master Admin session MFA).
3. **Server-side redaction** — assembly and redaction only on server; T3 never exported; T2 only where profile allows and permissions + step-up satisfied.
4. **Preview parity** — UI preview must use the same server pipeline as download (no client-only redaction).
5. **Bounded generation** — row/time caps; timeout and size limits; partial export flagged explicitly.
6. **CSV formula injection protection** — prefix/sanitize cells beginning with `=`, `+`, `-`, `@`, tab; UTF-8 BOM policy documented.
7. **Safe PDF generation** — hardened library path; no embedded scripts; external profile strips internal org/operator identifiers from **PDF metadata** (title/author/subject) and body.

## Artifact retention

- **On-demand generation** — no default long-lived export blob store.
- **Short-lived temporary artifacts** only when streaming requires buffer — TTL ≤ **1 hour**, secure delete, no backup tier.
- Retention plan (`25_`) does **not** define export artifact lifecycle.

## Pipeline

1. Authorize (permissions + step-up).
2. Assemble server-side from incident/health/diagnostic read APIs.
3. Redact per `22_SECURITY_AND_REDACTION_PLAN.md`.
4. Emit audit: `export.requested`, `export.completed`, `export.denied` (no sensitive payload in audit body).

## Frontend

- Export dialog on Incidents and Overview; disabled when permission or step-up missing.
- Nine-locale labels (`39_`).

## Tests

- Profile matrix: Management rejects CSV; Internal/External produce PDF+CSV.
- External PDF metadata scan: no internal `orgId` / operator email in XMP.
- CSV injection fixture cells safe.
- Negative: export without `incidents.active.read` → 403.

## Dependencies

- POPS-P6.1/P6.3 read APIs populated.
- IAM catalog from POPS-P3.3 before production enable.