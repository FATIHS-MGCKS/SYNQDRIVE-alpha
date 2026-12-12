# MOI P2 — Implementation plan handoff inputs

> **SUPERSEDED FOR FUTURE IMPLEMENTATION (2026-12-12):** Owner approved **MOI Lite Hybrid A+C** as the sole future implementation direction. Full-MOI P3–P10 sequencing below is **historical P1 input only**. Next planning operation: **`SYNQDRIVE_MOI_LITE_MASTER_IMPLEMENTATION_PLAN`** (not admitted). Do **not** restart full-MOI P2 planning.

## Recommended sequencing (historical — full MOI)

| Phase | Scope | Owner checkpoint |
|-------|-------|------------------|
| MOI-P2 | Master implementation plan admission | Owner approves plan SHA |
| MOI-P3 | App + ruleset + controller skeleton | O-01…O-10 |
| MOI-P4 | Queue + lease implementation | Negative merge tests |
| MOI-P5 | Ledger fragments + render CI | Validator green |
| MOI-P6 | Certification engine workflows | Dual attestation live |
| MOI-P7 | Watchdog schedules + notifications | |
| MOI-P8 | Security + chaos tests | Independent review |
| MOI-P9 | Controlled Normal Mode activation | Kill switch tested |
| MOI-P10 | Production verification | **Not** MOI on prod VPS per OD-014 |

## Deferred / unavailable

- Native GitHub Merge Queue as primary (unless Owner revises OD-002).
- 24/7 autonomous Cursor wake (`MOI-P1-BLK-WAKE` OPEN).
- External paid orchestration / DB.

## Test requirements

- Exclusive merge negative tests.
- Ledger deterministic hash tests.
- Mode transition fail-closed tests.
- Exact-HEAD CI on each docs/product PR (unchanged).

**Do not auto-start P2.**