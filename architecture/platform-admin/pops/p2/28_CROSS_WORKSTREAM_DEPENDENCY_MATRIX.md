# POPS-P2 — Cross-workstream dependency matrix (M06)

**Rule:** Mandatory external acceptance **blocks only named subphases** — unrelated POPS-P3…P10 packages remain executable post-admission.

| Producer authority | Consumer (POPS) | Contract / evidence | Workstream state (2026-12-15) | Blocks (hard) | Independent now | Release coupling |
|--------------------|-----------------|---------------------|--------------------------------|---------------|-----------------|------------------|
| Billing SaaS — Dashboard KPI | POPS-P5.1, POPS-P11.3 | `OperationalIncidentIngestV1`, KPI bilateral sign-off | BILLING-KPI admission merged; implementation PRs in flight | **POPS-P11.5** production cutover, **POPS-RELEASE.1** | POPS-P5.1 adapter coding after admission | RELEASE requires bilateral PASS |
| Master Admin Dashboard (MAD) | POPS-P11.1, POPS-P11.4 | Action Center incident consumer, regression suite | P1 XWS matrix on `main` via #2723 pending merge | **POPS-P11.5** cutover | POPS-P11.1 adapter after P6 | Coupled to OD-18 migration |
| Billing SaaS — Subscription (SUB) | None direct | No shared Prisma tables | SUB-P2 plan #2731 open | — | Full POPS plan | None |
| Stripe Integration (STI) | None direct | Webhooks unchanged | STI-P1 audit | — | Full POPS plan | None |
| DIMO integration | POPS-P5.3, POPS-P6.5 | Telemetry samples via existing DIMO MCP path | Production DIMO live | — | Ingestion design | None |
| IAM / platform permissions | POPS-P3.3, POPS-P6+ | `PlatformPermissionKey` enum extension PR | Verified catalog: `MASTER_BILLING`, deprecated `UI_AUDIT_*` only | Production guard rollout if enum PR delayed | Design + negative tests in plan | Enum merge before prod |
| Observability / Grafana | POPS-P9.2 | Dashboard UIDs | UID list in repo memos | POPS-P9.2 deeplink accuracy | POPS-P9.1 metrics native | None |
| DSRG deploy | POPS-RELEASE.1 | `cloud-agent-deploy.sh` + CI gate | Hostinger VPS standard | **POPS-RELEASE.1** only | All pre-release phases | Owner-only OD-19 |

## POPS-P11.5 legacy projection retirement (OD-18 / OD-19)

| Step | Action |
|------|--------|
| 1 | Keep `buildDashboardIncidents` / legacy projection **serving production** through POPS-P12 certification |
| 2 | POPS-P11.2 dual-read compare in non-prod + pre-cutover window |
| 3 | **POPS-P11.3** Billing bilateral PASS required before cutover |
| 4 | **POPS-P11.4** MAD regression PASS required before cutover |
| 5 | **POPS-P11.5** delivers flag-gated retirement readiness after **POPS-P11.3/11.4** bilateral PASS and **POPS-P12.2** certification — **no cyclic dep on P12.1 inside P11.5** |
| 6 | **Production** legacy adapter removal = P11.5 activation at Owner-authorized cutover (OD-18/19) — not merely merging readiness code |
| 7 | Rollback = re-enable legacy read flag (forward-fix preferred per `33_`); no mandatory 72h/7d parallel production |

**Contradiction resolved:** P11.5 is **not** early deletion of production compatibility; it is gated deprecation after certification + bilateral evidence.