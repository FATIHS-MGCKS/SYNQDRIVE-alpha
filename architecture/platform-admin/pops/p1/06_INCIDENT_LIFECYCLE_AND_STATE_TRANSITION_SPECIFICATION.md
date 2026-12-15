# POPS-P1 — Incident lifecycle and state transition specification

**Owner binding:** INC-01, INC-02  
**Baseline diagram:** `01_CANONICAL_TARGET_ARCHITECTURE.md` § lifecycle

## Primary state: `lifecycleStatus`

Mutually exclusive enum:

`DETECTED` | `OPEN` | `ACKNOWLEDGED` | `INVESTIGATING` | `RECOVERED` | `RESOLVED`

### Semantic definitions

| State | Entry criteria | Operator meaning | Exit guards |
|-------|----------------|------------------|-------------|
| DETECTED | First persisted signal | System saw issue; may auto-promote | Promote or merge into existing fingerprint |
| OPEN | Actionable, not acked | Needs attention | ack, investigate, recover, suppress policy |
| ACKNOWLEDGED | `acknowledgedAt` set | Ownership assigned; **not** fixed | investigate, recover, resolve (with policy) |
| INVESTIGATING | Runbook or manual flag | Active work | recover, resolve (blocked if policy requires recovery first) |
| RECOVERED | Underlying condition cleared | Monitoring green; pending closure | resolve |
| RESOLVED | Operator or policy closed | Historical record | None (immutable except admin reopen — P2 policy) |

## Orthogonal dimensions (must not collapse into lifecycle)

| Field | Purpose |
|-------|---------|
| `severity` | Operational impact class (`info` … `critical`) |
| `suppression` | Maintenance window / noise control (audit required) |
| `investigationRunbookId` | RUN-01 binding |
| `investigationProgress` | Persisted checklist state (`22_`) |

**Invariant (Owner):** Acknowledgement ≠ recovery ≠ resolution.

## Transition table

| From | Event | To | Side effects |
|------|-------|-----|--------------|
| DETECTED | `promote` | OPEN | `firstActionableAt` |
| OPEN | `operator_ack` | ACKNOWLEDGED | `acknowledgedAt`, actor |
| OPEN | `start_investigation` | INVESTIGATING | optional runbook attach |
| ACKNOWLEDGED | `start_investigation` | INVESTIGATING | |
| *active* | `recovery_detected` | RECOVERED | `recoveredAt`, link recovery event |
| RECOVERED | `operator_resolve` | RESOLVED | `resolvedAt`, resolution note |
| OPEN | `recovery_detected` | RECOVERED | allowed when auto-recovery policy on |
| RESOLVED | `admin_reopen` | OPEN | **P2** — requires SEC-01 elevated permission |

Illegal transitions (fail closed): `RESOLVED` → `ACKNOWLEDGED` without reopen; `ACKNOWLEDGED` → `DETECTED`.

## Events (append-only)

Every transition emits `IncidentLifecycleEvent` with:

- `eventType` (enum mirroring transition)
- `occurredAt` (domain time if supplied else ingest time — see `10_`)
- `recordedAt` (server UTC)
- `actor` (user id or `system:adapter:{source}`)
- `correlationId`

## UX mapping (current defects addressed)

| P0B finding | Target behavior |
|-------------|-----------------|
| AF09 / state always `open` | Persisted `lifecycleStatus` drives chip |
| F13 timeline copy | Events sourced from chronology, not duplicated summary |
| F03 navigation | Drawer deep link preserves list context (`19_`) |

## Concurrency

- Optimistic versioning on incident row (`version` integer).
- Conflicting transitions return `409` with current state snapshot.