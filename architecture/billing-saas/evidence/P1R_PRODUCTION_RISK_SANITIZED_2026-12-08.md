# P1R production risk — sanitized P2 admission baseline

| Field | Value |
|-------|-------|
| Assessment mode | Owner-authorized, read-only |
| Assessment date | 2026-12-08 |
| P1 contract merge | `3a50a3a09cdd4ad5efe3afbd9e283de40c327bb0` |
| Production release observed | `1f8e09136a367354eb57c309d3b20152e50e30f5` |
| Overall classification | `EXPOSURE_FOUND` |
| P2 isolated development | `ALLOWED` |
| P2 production rollout | `BLOCKED` |

This repository evidence is deliberately sanitized. It contains no production object IDs,
credentials, raw logs, customer identifiers, or provider secrets.

## Confirmed aggregate findings

| Family | Result |
|--------|--------|
| DRAFT commercial references | 0 |
| Price-tier integrity anomalies | 0 |
| Effective-window anomalies | 0 |
| Local multi-tier version mapped to flat Stripe `per_unit` Price | **1** (four local tiers) |
| Archived catalog mapping with local references | **1** (continuity inventory; not auto-exposure) |
| Lifecycle dead-letter events | **3** |
| Primary sync dead-letter deliveries | **3** |
| Provider-linked ACTIVE/TRIALING/PAST_DUE subscriptions | 0 |
| Stripe runtime mode | TEST |

## Unknown evidence retained

- Historical commercial immutability completeness remains `UNKNOWN`; current rows and
  application audit counts do not prove that unlogged historical database writes never
  occurred.
- Per-replica orchestration/worker activation remains partially `UNKNOWN`.

## P2 binding consequences

1. P2 development may implement isolated backend integrity/atomicity only.
2. No production data repair, replay, mapping deactivation, Stripe mutation, deploy, or
   worker activation is authorized by this evidence.
3. P2 publication facts must not admit the legacy consumer to payload-v2 events.
4. P2 production rollout remains blocked by the frontend revision contract, mixed-replica
   incompatibility/full-outage requirement, confirmed P1R exposures, and later P3/P4/P5
   gates.
5. This evidence does not classify Production as safe.
