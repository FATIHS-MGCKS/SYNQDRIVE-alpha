# POPS-P2 — Direct certified cutover plan (OD-18 Option A)

**Supersedes:** P1 `33_` requirements for mandatory **72-hour** or **7-day** production parallel observation and persistent shadow writers.

## Target migration model

| Stage | Write authority | Read authority | Notes |
|-------|-----------------|----------------|-------|
| **Pre-cutover dev/staging** | Ingestion → DB; optional projection **compare-only** adapter | DB primary + projection diff metrics | Bounded verification — **not** production shadow |
| **Production cutover** | **Single** Incident Authority (DB) | DB + canonical read APIs | Feature-flag gated; Owner RELEASE |
| **Post-cutover** | DB only | DB canonical APIs | **POPS-P11.5** activates retirement only after P12.2 + bilateral PASS + Owner RELEASE (not before) |

## Cutover prerequisites (all required)

- POPS-P12 migration certification PASS on representative data
- Master Dashboard regression + bilateral Billing/MAD PASS
- Security + i18n certification PASS
- Rollback drill PASS (`33_`)
- Exact-SHA CI SUCCESS on deployment candidate
- **Separate** Owner production authorization (OD-19)

## Identity and data rules

- Preserve `publicId` per P1 `33_` where projection keys align
- No fabricated historical incidents or timestamps
- Intentional correctness fixes documented vs legacy projection defects
- Idempotency keys prevent replay resurrection of deleted incidents (OD-12)

## Explicitly forbidden

- Mandatory multi-day production dual-write observation period
- Competing authoritative writers after cutover flag ON
- Destructive rollback that drops persisted investigation history