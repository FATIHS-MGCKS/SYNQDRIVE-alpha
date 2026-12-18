# HM-P5 deferred findings attestation (HM-OWN-15)

| Field | Value |
|-------|-------|
| **Owner decision** | **HM-OWN-15** — defer downstream intelligence integrations until Rental redesign; findings remain traceable |
| **Plan** | Master plan §4 HM-P5 + findings matrix §5 |
| **Scope admission** | [`HM_P5_SCOPE_2026-12-18.md`](HM_P5_SCOPE_2026-12-18.md) |
| **Epistemic** | **CONFIRMED** Owner direction from admitted master plan; **not** a technical pass of deferred capabilities |

## Disposition (P5 scope — repository admission)

| Finding | Severity (retained) | P5 action | Reopen trigger |
|---------|---------------------|-----------|----------------|
| **HM-F-004** | HIGH | **`DEFERRED_BY_OWNER_SCOPE`** — `HighMobilityTelemetryRoutingService` remains log-only stubs; no trip/health/battery/energy consumer wiring | Owner admits Rental redesign downstream routing scope **or** explicit HM downstream consumer phase beyond P7 |
| **HM-F-011** | HIGH | **`DEFERRED_BY_OWNER_SCOPE`** — no HM ignition/location feed to Trip FSM or DIMO Segment architecture | Same as F-004; any HM trip boundary work requires separate architecture admission |
| **HM-F-010** | MED | **IN SCOPE FOR REPAIR** — minimal HM `connectivityRuntime` projection with truthful unknown/pending/stale semantics (**not** deferred) | N/A — closure target is P5 implementation + tests |

## Negative proof obligations (implementation)

Implementation must ship automated proof that:

1. No new imports from trip FSM, DIMO segment writers, rental health intelligence calculators, or abuse/driving-score pipelines appear on HM ingestion hot paths.
2. `route()` and adapter stubs remain side-effect free beyond debug logging (P4-A/P4-E lineage extended).
3. DIMO vehicles' connectivity assembly paths are unchanged in behavior for fixtures pinned in P4-E inventory.

## Non-claims

- **Does not** certify HM trip/health/battery functionality.
- **Does not** remove HIGH severity labels from F-004/F-011 — deferral is **Owner scope**, not risk acceptance.
- **Does not** authorize production deploy or credentialed simulator proof.