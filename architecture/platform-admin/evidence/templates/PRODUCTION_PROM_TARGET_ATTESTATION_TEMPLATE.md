# Production Prometheus target attestation (read-only template)

**Use only with explicit Owner production read authorization.** Planning agents must **not** execute this template.

| Field | Value |
|-------|-------|
| Attestation ID | PAD-EV-PROM-TARGETS-YYYYMMDD |
| Main / deploy SHA | |
| Reviewer | Human operator (not planning agent) |
| Evidence path | `architecture/platform-admin/evidence/PRODUCTION_PROM_TARGET_ATTESTATION_<date>.md` |

## Checklist

1. Copy deployment registry → `SYNQDRIVE_EXPECTED_BACKEND_TARGETS` JSON (instance, job, replicaId).
2. Query Prometheus `up{job="synqdrive-backend"}` at attestation time; store raw output.
3. Compute: expected, discovered, reachable, failed, missing sets per operational signal contract §3.
4. Confirm `expectedMembership.length > 0`.
5. Sign: operator name + timestamp (Europe/Berlin).

## Pass / fail

| Result | Condition |
|--------|-----------|
| PASS | failed=∅, missing=∅, all scrape ages < TTL candidate |
| FAIL | any failed/missing/empty expected set |
| BLOCKED | production access not authorized |