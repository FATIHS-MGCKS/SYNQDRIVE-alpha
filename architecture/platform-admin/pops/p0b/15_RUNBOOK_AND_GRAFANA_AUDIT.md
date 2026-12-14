# POPS-P0B — Runbook and Grafana audit

| Verdict | Result |
|---------|--------|
| **RUNBOOK_AUDIT** | **BROKEN_RELATIVE_PATHS** |
| **GRAFANA_AUDIT** | **NO_ACTIONABLE_DEEP_LINKS** |

## Runbooks (F04 — CONFIRMED_DEFECT)

- Incident “Runbook” actions resolve **relative `docs/...` paths** inside SPA → land on **Platform Overview** or wrong shell route, not documentation content.
- Registry/mapping incomplete for issue-specific runbooks (P0A inventory retained).

## Grafana Ops

- AF15: path is informational, not authorized deep link with context propagation.
- Owner report: Grafana Ops opens **Core/Processing** view — consistent with **mislabeled/misrouted** action (**CONFIRMED_DEFECT** code-level).

## Security

Runbook and Grafana targets must respect master admin auth; P0B did not weaken controls.

## Evidence

- `16_FRONTEND_NAVIGATION_STATE_AUDIT.md`
- Backend runbook URL fields on incident DTO
- Static tests: `platform-ops-url`, `master-nav-url` (21 cases cited frontend sub-agent)

## P1 candidate

Canonical runbook delivery mechanism (in-app docs route vs external) — `24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md`.