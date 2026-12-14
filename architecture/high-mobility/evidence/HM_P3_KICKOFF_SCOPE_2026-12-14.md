# HM-P3 kickoff scope (canonical onboarding — admission only)

| Field | Value |
|-------|-------|
| **Prerequisite** | **`HM-P2_PHASE_EXIT=YES`** on `main` @ `5c8aa7ae7` |
| **Plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **Normative** | Master plan §4 HM-P3; NC-04..NC-06; VO authority coordination |
| **Status** | **ELIGIBLE** after HM-P2 phase-exit PR merges |

## Objective (repository scope)

Canonical **Vehicle Onboarding** HM path: delegate active registration to VO case/readiness/activation; enforce exclusive provider/link invariants; retire active `DIMO_PLUS_HM` writers in candidate; **no** production cohort migration execution (P8).

## Planned slice sequence (indicative)

| Slice | Focus |
|-------|--------|
| P3-A | HM activation PG/HTTP (pending, retries, failure) |
| P3-B | Concurrent exclusivity / cross-tenant identity |
| P3-C | Disconnect / switch / offboard identity + single outbox |
| P3-D | Legacy upgrade/rollback fixtures (dry-run prerequisites) |
| P3-E | DIMO + V2B regression preservation |

## Primary write set (indicative — not granted until slice PRs)

| Area | Paths |
|------|--------|
| VO / registration | `vehicle-onboarding`, HM registration services, provider-link authority |
| DB | additive migrations, constraints under VO ownership |
| FE | minimal shared-client compatibility only where required |

## Out of scope

- `BILLING_SINGLE_RAIL` flag arm, production destructive migration, Smartcar, P8 credentialed writes

## Exit gates (phase)

Per plan §4 HM-P3 exit (P3-A..E); independent reviews; exact-head CI; coordinate **Vehicle Onboarding** + **High Mobility** authorities on every substantive PR.

## Explicit denials

Production deploy, provider paid activation, MOI Normal Mode, credentialed simulator until P8 owner scope.