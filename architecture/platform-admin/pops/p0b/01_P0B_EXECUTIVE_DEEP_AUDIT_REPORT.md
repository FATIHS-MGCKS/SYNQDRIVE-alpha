# POPS-P0B — Executive deep audit report

## Summary

Master Admin **Plattform & Betrieb** (`?view=platform-ops`) is a **real, shipped** operational hub with NestJS `PlatformOpsService` and a React hub under `frontend/src/master/platform-ops/`. It **composes** health, billing counts, resilience, queues, and monitoring alerts into a **shared** incident projection (`buildDashboardIncidents`) — **not** a persisted incident lifecycle.

Independent P0B verification **confirms** most P0A code-level conclusions and **upgrades** several Owner findings from `OWNER_SCREENSHOT_DESCRIPTION` / `CODE_VERIFIED` to **CONFIRMED_DEFECT** on the frontend (navigation, i18n, runbooks, diagnostics shell, duplicate refresh).

## Most significant verified root causes

1. **Incident timestamps** — Billing/queue/resilience/support source incidents use `detectionTime = evaluatedAt` with `onsetAuthoritative: false`; ops sets `evaluatedAt` to request `generatedAt` → **ages reset on every fetch** (F11, F23 cluster).
2. **Diagnostics UX** — Backend stub `{ serviceId, timestamp }`; drawer renders only `correlationId|requestId|lastError` → **empty “Diagnostik”** with visible header (F12).
3. **Navigation state** — Opening incident from overview **navigates to `incidents` section**, unmounting overview “active problems” (F03 **CONFIRMED_DEFECT**).
4. **Runbooks** — `RUNBOOK_URLS` are relative `docs/...` paths; drawer uses raw `<a href>` → **wrong origin** (F04).
5. **Dashboard vs Ops divergence** — Same projection function; **billing** (live `BillingAdminService` vs blocked KPI port), **support** (dashboard may count; ops hardcodes `0`), **Action Center health stub** → **different incident sets** (F09, AF05).
6. **Health semantics** — `computeGlobalState` ORs **domain chips** with **any critical/warning incident**; worker domain can be healthy while **delayed enrichment** alert exists (F14); global **critical** with healthy-looking domains possible (F25).
7. **i18n** — Hub chrome predominantly hardcoded German/English mix; not 9-locale (F01 **CONFIRMED_DEFECT**).
8. **Section IA** — `MasterPageTabs` not rendered (missing `tabsAriaLabel`) — seven sections only via sidebar/URL (F02, AF01).

## Operational architecture assessment (IST)

| Layer | Assessment |
|-------|------------|
| **Incident “system”** | Computed projection; stable string IDs; **no** ack/resolve/history store |
| **Authority** | Split: canonical evaluator (`evaluatePlatformOperationalStatus`), ops `computeGlobalState`, incident composer, dashboard caches |
| **Diagnostics** | Placeholder contract; insufficient for incident investigation |
| **Cross-surface** | Master Dashboard V2 and legacy operational dashboard can **contradict** Ops on billing/support incidents |
| **Integrations** | DIMO webhook panel exists; HM/Voice/WhatsApp/Resend **not** in 19-row ops service contract |
| **Observability** | Grafana flags/placeholders; no unified Ops deep-link architecture |

## Serious operational risks

- Operators may **chase stale or zero-second** incident ages and believe events are new on every refresh.
- **False confidence** when domain chips are green but global state is critical (or vice versa).
- **Broken runbooks** and weak Grafana paths increase MTTR.
- **Dashboard ↔ Ops mismatch** can split incident response across surfaces.
- **No audit trail** for incident acknowledgement/resolution (compliance/ops process gap).

## Preserve (working intent)

- Shared `buildDashboardIncidents` as **single composer** for incident DTO shape.
- Rich ops API surface (`/admin/ops/*`) for queues, workers, resilience, DIMO health.
- Drilldown URL contract (`platform-ops-url.ts`) and Master Dashboard AC20 navigation tests.
- Tenant guards on platform-admin HTTP paths (see `p0b/19_`).

## P1 decision themes (not approved)

See `24_CANDIDATE_P1_OWNER_DECISION_REGISTER.md`: incident persistence vs projection-only; timestamp contract; diagnostic DTO; dashboard boundary; support incident wiring; i18n; navigation/drawer UX; runbook routing.

## Evidence limitations

- No production Master Admin UI session; Owner observations retained as **OWNER_REPORTED**.
- Mobile overlap (F24) **NEEDS_RUNTIME**.
- Production SHA/release not re-validated on VPS in this pass.