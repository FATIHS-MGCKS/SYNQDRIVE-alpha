# POPS-P1 — Acceptance and regression certification requirements

**Purpose:** Define **exit criteria** for **authorized implementation (P3+)** against P1 architecture. P2 produces the **master plan** only (`00_WORKSTREAM_PHASE_BOUNDARIES.md`).

## Global gates

| Gate | Requirement |
|------|-------------|
| CI | Backend + frontend tests green; `i18n:check` |
| Registry | `validate-module-registry.sh` when module authorities updated |
| Architecture governance | Completion report per `Architectur-Updates.mdc` |

## Owner decision conformance

| Decision | Acceptance test theme |
|----------|----------------------|
| INC-01 | Persisted lifecycle + federated diagnostics |
| INC-02 | Timestamp invariants (`10_` matrix) |
| INC-03 | Provider contract compliance |
| XWS-01 | Four conflict scenarios in `14_` |
| HEALTH-01 | Six dimensions + explainability |
| NAV-01 | F03 deep link scenarios (`19_`) |
| NAV-02 | Five tabs + tab-scoped polling |
| RUN-01 | Runbook registry + no auto-resolve |
| I18N-01 | Nine locales for new keys |
| OBS-01 | Grafana contract + log bounds |
| SEC-01 | Fail closed + audit events |

## Mandatory regression IDs

All **CONFIRMED_DEFECT** rows in `34_` must have automated or scripted regression where feasible.

### Priority 0 (release blockers)

F03, F04, F06, F11, F12, F20, F23, AF02, AF05, P0B-AF01, P0B-AF04, P0B-AF11, P0B-AF13, P0B-AF14

### Priority 1

Health semantics F14, F18, F25; observability AF15; support/billing parity.

### NAV-02 mandatory UX regression (includes F10)

| Requirement | Mandate |
|-------------|---------|
| Desktop / tablet / mobile viewport | Playwright (or equivalent) — **required** |
| Drawer state restoration | F03 scenarios — **required** |
| Light + Dark mode | **required** |
| Nine-locale i18n snapshots | **required** for ops shell changes |
| Overview visual parity (F10) | **Mandatory** — not optional |

## Dual-read certification (M1)

| Metric | Threshold |
|--------|-----------|
| `publicId` set equality | 100% match |
| Severity mismatch | < 0.1% with documented exceptions |

## Sign-off roles

| Role | Responsibility |
|------|----------------|
| POPS engineering | Test execution |
| MAD owner | XWS consumer acceptance |
| Owner | Deploy authorization (separate) |

## Explicit non-claims

Merge ≠ deploy ≠ production-verified (lifecycle vocabulary per `AGENTS.md`).