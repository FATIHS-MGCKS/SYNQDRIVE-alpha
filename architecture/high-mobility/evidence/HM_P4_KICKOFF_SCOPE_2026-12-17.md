# HM-P4 kickoff scope (canonical telemetry — admission only)

| Field | Value |
|-------|-------|
| **Prerequisite** | **`HM-P3_PHASE_EXIT=YES`** on `main` @ `14620fc18` |
| **Plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **Normative** | Master plan §4 HM-P4; NC retention/attribution; shared DIMO/VDC coordination |
| **Status** | **ELIGIBLE** after HM-P3 phase-exit PR merges |
| **MCE** | Fragments-only feature PRs; full cert on implementation slices |

## Objective (repository scope)

Canonical **HM telemetry** normalization and persistence: versioned mapping, PostgreSQL current-state projection, ClickHouse historical handoff using **existing** platform stores — **no** new infrastructure, **no** historical backfill, **no** deferred intelligence module wiring.

## Planned slice sequence (indicative)

| Slice | Focus |
|-------|--------|
| P4-A | Mapping / quality contract tests |
| P4-B | PostgreSQL concurrency and current-state persistence |
| P4-C | ClickHouse real-engine schema, history, retry regression |
| P4-D | Tenant / retention / delete semantics |
| P4-E | DIMO unchanged regression suites |

## Primary write set (indicative — not granted until slice PRs)

| Area | Paths |
|------|--------|
| HM ingestion | `high-mobility` ingestion/normalization, signal contracts |
| Persistence | VLS / ClickHouse writer compatibility, migrations under owning authorities |
| Tests | disposable PG + ClickHouse CI gates per slice admission |

## Out of scope

- New telemetry stack, bulk import/backfill, Trip/Driving/Battery intelligence consumers, production deploy, credentialed simulator (P8)

## Exit gates (phase)

Per plan §4 HM-P4 exit (P4-A..E); independent reviews; exact-head CI; coordinate **High Mobility** + shared telemetry authorities on every substantive PR.

## Explicit denials

Production deploy, provider paid activation, MOI Normal Mode, credentialed simulator until P8 owner scope.