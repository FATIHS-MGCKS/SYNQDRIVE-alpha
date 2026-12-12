# PRS — data retention contract

**Owner:** PRS-OD-011

## Policy engine

Reuse central retention/scheduling infrastructure (IAM retention patterns, business audit) — policy records:

- `purpose` (research, acquisition, suppression, audit)
- `retentionPeriod` — **OWNER_DECISION_REQUIRED** / **LEGAL_APPROVAL_REQUIRED** for concrete durations
- `action` (retain, review, archive, delete, anonymize)

## Scope entities

Prospects, snapshots, contacts, activities, tasks, AI results, import files (object storage refs), Redis cache keys, BullMQ completed jobs, logs, backups (coordination with DSRG), suppression stubs.

## Erasure

- DSAR export package via compliance export API.
- Erasure: cascade rules preserving lawful suppression minimization and audit attestations.
- Archival **not** a substitute for legally required erasure.

## Converted customers

Post-conversion prospect history retention policy separate from org operational data — linked by `convertedOrgId` reference only.