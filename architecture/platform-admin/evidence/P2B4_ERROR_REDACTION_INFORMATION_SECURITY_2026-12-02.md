# P2B.4 — Error redaction and information security (OD-P2B-07 / OD-P2B-08)

**Date:** 2026-12-02 (Europe/Berlin)  
**Baseline merge:** `49bcd5f22d9592236c28b3b0927c6224aa6f5463` (P2B.3 merged)  
**Scope:** P2B.4 only — PAD-DEC-022, PAD-DEC-023; PAD-DEC-025 preserved  
**Merge / deploy:** **NO**

## Exposure inventory (pre-remediation)

| Path | Leak class |
|------|------------|
| `GET /api/v1/admin/platform-health` → `observability` | Internal Grafana/Prometheus URLs, German SSH tunnel instruction with production host |
| `GET /api/v1/admin/dashboard/operational` → embedded `platformHealth` | Same observability block + poll-failure alert summaries with raw `errorMessage` |
| `GET /api/v1/admin/ops/tools` | URLs + `sshTunnelExample` with Hostinger host |
| `moduleErrors.*` via `moduleErrorFromDependencyFailure` | Raw `Error.message` for non-P2B.3 failures |
| `PlatformOpsService.loadContext` | Raw exception strings in `moduleErrors` |
| `MasterDashboardView` partial-unavailable banner | Hardcoded German + raw `moduleErrors` text |

## Canonical authority

| Artifact | Role |
|----------|------|
| `shared/master-dashboard/consumer-safe-error-contract.ts` | Stable codes, legacy markers, i18n key mapping |
| `backend/src/synq/master-dashboard/p2b4-consumer-safe-error.ts` | Structural projection, classification, sanitized server diagnostics |
| R9 `r9-global-cache-sanitizer.ts` | **Preserved** — unchanged authority (SEC19) |

## Acceptance (executable)

| IDs | Evidence |
|-----|----------|
| SEC01–SEC12 | `p2b4-consumer-safe-error.spec.ts`, `master-dashboard-p2b4-sec.p2b4.spec.ts`, TSX smoke on agent VM |
| SEC13 | Nine-locale `master.dashboard.error.module.*` keys + `module-error-presentation.test.ts` |
| SEC14 | Dashboard partial-unavailable uses i18n; ops tools tab uses restricted description |
| SEC09–SEC10 | P2B.3 timeout/admission markers unchanged |
| SEC19 | R9 sanitizer tests untouched |

**Inherited debt:** Full-repo Vitest/Jest suites and security-governance HTTP debt on `main` — documented, not waived.

**Registry:** Platform Admin remains `AUDIT_IN_PROGRESS`.