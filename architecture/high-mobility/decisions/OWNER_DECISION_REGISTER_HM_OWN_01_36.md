# Owner decision register — HM-OWN-01 … HM-OWN-36

**Status:** `OWNER_APPROVED` (architectural direction; **not** implementation authorization)  
**Source:** Owner architecture decision process 2026-12-09 · recorded in [`../plans/HM_MASTER_IMPLEMENTATION_PLAN.md`](../plans/HM_MASTER_IMPLEMENTATION_PLAN.md) §1  
**Supersedes (in current scope):** multi-app HM product configuration, DIMO_PLUS_HM active paths, separate SYNQDRIVE sandbox stack, sandbox billing suppression / mocking of normal activation events, multiple vehicle registration entrypoints.

| ID | Contract summary |
|----|------------------|
| HM-OWN-01 | Independent DIMO, HM, Smartcar integrations; no provider combinations in current scope |
| HM-OWN-02 | Retain canonical Vehicle Onboarding authority; complete provider-specific paths |
| HM-OWN-03 | One durable `Vehicle.id`; controlled provider switch; existing tenant transfer rules |
| HM-OWN-04 | At most one active telemetry provider per vehicle |
| HM-OWN-05 | Activation only after provider-specific readiness under approved policies |
| HM-OWN-06 | Existing lifecycle outbox and single Billing authority |
| HM-OWN-07 | Distinguish disconnect, switch, registry offboarding |
| HM-OWN-08 | Retire `DIMO_PLUS_HM` and parallel HM registration; preserve historical data |
| HM-OWN-09 | Smartcar separate workstream; no multi-provider combinations now |
| HM-OWN-10 | **One HM app** per deployment/env; consolidate Health+Telemetry apps; no live+sandbox credentials together |
| HM-OWN-11 | Remove DIMO_PLUS_HM from active registration; controlled legacy treatment |
| HM-OWN-12 | Repair security/isolation/webhook defects before credentialed simulator tests |
| HM-OWN-13 | Separate clearance, connectivity, registry lifecycle |
| HM-OWN-14 | Secure telemetry receipt, normalization, current-state, provenance, quality |
| HM-OWN-15 | Defer downstream intelligence until Rental redesign |
| HM-OWN-16 | Historical HM in existing ClickHouse; current state in PostgreSQL |
| HM-OWN-17 | No independent SYNQDRIVE sandbox; official provider simulators in existing app |
| HM-OWN-18 | Reuse existing server, PostgreSQL, ClickHouse, Redis, workers |
| HM-OWN-19 | Minimal same-app safety contract (environment, collisions, commercial side effects) |
| HM-OWN-20 | Official free HM simulators within verified limits; no paid real activation |
| HM-OWN-21 | Normal Billing with Stripe TEST; no separate billing / suppression of activation events |
| HM-OWN-22 | Functional E2E certification of registration, telemetry, billing, offboarding, Stripe |
| HM-OWN-23 | Respect Billing authority and concurrent workstreams |
| HM-OWN-24 | Reuse provider-neutral telemetry contracts; minimal DIMO path change |
| HM-OWN-25 | Per-signal freshness, provenance, dedupe, atomic processing, stale protection |
| HM-OWN-26 | PostgreSQL current + ClickHouse history; no extra infrastructure; no unauthorized backfill |
| HM-OWN-27 | Minimal HM connectivity; no DIMO hardware logic or deferred intelligence |
| HM-OWN-28 | Master Admin Vehicles: Overview, DIMO, HM, Smartcar (Hybrid B+C) |
| HM-OWN-29 | Single central registration entrypoint from Overview only; one backend authority |
| HM-OWN-30 | Tenant isolation, provenance, retention, controlled deletion |
| HM-OWN-31 | Account for all 28 P0 findings (repair, validation, deferral, supersession) |
| HM-OWN-32 | Verify official provider contracts (REST, OAuth, MQTT, webhooks, clearance, costs) |
| HM-OWN-33 | Mandatory PG, ClickHouse, backend, frontend, E2E regressions |
| HM-OWN-34 | Post-admission: autonomous phase merge only after gates (not active until admission) |
| HM-OWN-35 | Separate Owner approval for server access, deploy, productive migrations, credentialed tests |
| HM-OWN-36 | Evidence-based certification, reviews, exact-HEAD CI; no premature AUTHORITY_ACTIVE |

## Preserved preexisting decisions (cross-reference)

See master plan §1.1: `VO-DEC-OWN-3/4/5B/6`, V2B-PR6 billing single rail, P0 G10, reconciliation of `HM-DEC-P1-001..004`.