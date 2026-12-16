# Platform Admin — evidence index

| ID | Type | Description | Source |
|----|------|-------------|--------|
| PAD-EV-P0 | HISTORICAL | P0 read-only audit conclusions (F01–F13, six evaluators, production partial) | Agent transcript `bc-01a203d0` / operation P0 |
| PAD-EV-REPO-MAIN | CONFIRMED | Repository inspection @ `aa1e105e9d85ddec1077038b60cc5dea843c4d39` | git show origin/main |
| PAD-EV-PROD-RELEASE | CONFIRMED | Production release path + SHA | SSH 2026-11-29T16:56Z |
| PAD-EV-PROD-READY | CONFIRMED | Readiness both replicas | curl :3001 :3002 |
| PAD-EV-PROD-PROM | CONFIRMED | Prometheus targets + worker_runtime | :9090 query |
| PAD-EV-PROD-AM | CONFIRMED | Alertmanager active alerts | :9093 v2 API |
| PAD-EV-PROD-BACKUP | CONFIRMED | Backup textfile timestamp | `/opt/synqdrive/shared/node-exporter-textfile/synqdrive_backup.prom` |
| PAD-EV-PROD-DB | CONFIRMED | Bounded SQL aggregates | read-only psql 2026-11-29 |
| PAD-EV-PR2547 | CONFIRMED | P2A merged #2547 @ `3f93ba937`; R1–R3 on `main`; not production-verified | PR #2547 |
| PAD-EV-P2A-R1-EDGE | CONFIRMED_BRANCH | Queue coverage, OD5 retained-failure separation, monitoring freshness, source metadata, tests, and USR-P3A baseline evidence | [`P2A_R1_RUNTIME_EDGE_SEAL_2026-11-29.md`](P2A_R1_RUNTIME_EDGE_SEAL_2026-11-29.md) |
| PAD-EV-P2A-R1-PACKAGING | CONFIRMED_BRANCH | Canonical backend `dist/src` packaging restored through a guarded shared-contract backend mirror; clean-build and runtime-asset evidence | [`P2A_R1_BUILD_PACKAGING_REPAIR_2026-11-29.md`](P2A_R1_BUILD_PACKAGING_REPAIR_2026-11-29.md) |
| PAD-EV-P2A-R2 | CONFIRMED_BRANCH | Client observation projection, last-known retention, session isolation, dashboard/sidebar parity; R2 matrix tests | [`P2A_R2_OBSERVATION_SESSION_SAFETY_2026-11-29.md`](P2A_R2_OBSERVATION_SESSION_SAFETY_2026-11-29.md) |
| PAD-EV-P2A-R3 | CONFIRMED | R3 traceability matrix, composer contract, nine-locale safety UI, Playwright E01–E16 + axe; accepted in scope PAD-DEC-026 | [`P2A_R3_FINAL_ACCEPTANCE_CERTIFICATION_2026-11-30.md`](P2A_R3_FINAL_ACCEPTANCE_CERTIFICATION_2026-11-30.md) |
| PAD-EV-P2B1 | CONFIRMED | P2B.1 AUTH01–AUTH16 HTTP certification; OD-P2B-01..09; RolesGuard platform MASTER_ADMIN fix; merged #2550 | [`P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md`](P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md) |
| PAD-EV-P2B2 | CONFIRMED | P2B.2 merged #2552; CACHE01–CACHE20; AbortSignal transport; R9 cache authority | [`P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md`](P2B2_CACHE_SESSION_ISOLATION_2026-12-01.md) |
| PAD-EV-P2B3 | CONFIRMED | P2B.3 merged @ `49bcd5f22`; TIME/ADV matrix; PAD-DEC-025 | [`P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md`](P2B3_TIMEOUT_FAILURE_RESILIENCE_2026-12-01.md) |
| PAD-EV-P2B4 | CONFIRMED | P2B.4 merged @ `0886d3a15`; consumer-safe errors; SEC01–SEC20; #2555 | [`P2B4_ERROR_REDACTION_INFORMATION_SECURITY_2026-12-02.md`](P2B4_ERROR_REDACTION_INFORMATION_SECURITY_2026-12-02.md) |
| PAD-EV-P2B5 | CONFIRMED | P2B.5 merged #2556 @ `19121e7c8`; OD-P2B-09 permanent CI; CI run `47678085474` | [`P2B5_INTEGRATED_CERTIFICATION_PERMANENT_CI_2026-12-03.md`](P2B5_INTEGRATED_CERTIFICATION_PERMANENT_CI_2026-12-03.md) |
| PAD-EV-P2B6-ACCEPTANCE | CONFIRMED | Independent read-only acceptance @ `19121e7c8` | [`P2B6_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-06.md`](P2B6_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-06.md) |
| PAD-EV-P2B-GOVERNANCE-CLOSEOUT | CONFIRMED | Owner PAD-DEC-026..028; certification baseline; inherited debt; P2C authorization | [`P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md`](P2B_FINAL_GOVERNANCE_CLOSEOUT_2026-12-06.md) |
| PAD-EV-CI-P1-OD-CI-02 | CONFIRMED_BRANCH | Attempt-scoped P2B.5 evidence artifacts; partial-rerun fail-closed; ART01–ART14 | [`CI_P1_ARTIFACT_PROVENANCE_OD_CI_02_2026-12-06.md`](CI_P1_ARTIFACT_PROVENANCE_OD_CI_02_2026-12-06.md) |
| PAD-EV-P2C6-CLOSURE | CONFIRMED_BRANCH | P2C.6 currency fail-closed (CUR01–CUR05); governance reconciliation; pre-merge cert `33295a252` / `48399407249` | [`MASTER_DASHBOARD_P2C6_INDEPENDENT_CLOSURE_2026-12-09.md`](MASTER_DASHBOARD_P2C6_INDEPENDENT_CLOSURE_2026-12-09.md) |
| PAD-EV-P2C-LIFECYCLE | CONFIRMED | P2C merge @ `e7c86ae2e`; post-merge cert reconciliation; admission deviations preserved | [`MASTER_DASHBOARD_P2C_LIFECYCLE_ATTESTATION_2026-12-10.md`](MASTER_DASHBOARD_P2C_LIFECYCLE_ATTESTATION_2026-12-10.md) |
| PAD-EV-P3-P9-PLAN | PROPOSED | P3–P9 plan pack R1 — **NOT_ADMITTED** | [`../plans/MASTER_DASHBOARD_V2_P3_P9_EXECUTION_PLAN.md`](../plans/MASTER_DASHBOARD_V2_P3_P9_EXECUTION_PLAN.md) |
| PAD-EV-P3-P9-REVIEW-R1 | CONFIRMED | Independent technical review HOLD + remediation R1 | [`MASTER_DASHBOARD_V2_P3_P9_INDEPENDENT_TECHNICAL_REVIEW_2026-12-10.md`](MASTER_DASHBOARD_V2_P3_P9_INDEPENDENT_TECHNICAL_REVIEW_2026-12-10.md) |
| PAD-EV-P3-P9-FINAL-ACCEPTANCE | CONFIRMED | Final independent plan + P2C acceptance PASS | [`MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-10.md`](MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ACCEPTANCE_2026-12-10.md) |
| PAD-EV-P2C-HOLISTIC | CONFIRMED | P2C holistic acceptance sealed | [`MASTER_DASHBOARD_P2C_HOLISTIC_ACCEPTANCE_2026-12-10.md`](MASTER_DASHBOARD_P2C_HOLISTIC_ACCEPTANCE_2026-12-10.md) |
| PAD-EV-P3-P9-OWNER-SEAL | CONFIRMED | Owner decisions recorded; plan merged #2585 | [`MASTER_DASHBOARD_V2_OWNER_DECISION_SEAL_2026-12-10.md`](MASTER_DASHBOARD_V2_OWNER_DECISION_SEAL_2026-12-10.md) |
| PAD-EV-P3-P9-PLAN-MERGED | CONFIRMED | Plan PR #2585 @ `ab9b07f36` on `main` | [`MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md`](../plans/MASTER_DASHBOARD_V2_P3_P9_PLAN_ADMISSION_RECORD.md) |
| PAD-EV-P3-P9-ADMISSION-REVIEW | PROPOSED | Independent final admission review PASS (candidate) | [`MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ADMISSION_REVIEW_2026-12-10.md`](MASTER_DASHBOARD_V2_INDEPENDENT_FINAL_ADMISSION_REVIEW_2026-12-10.md) |
| PAD-EV-P3-P9-OWNER-ADMIT | PROPOSED | OD-MD-PLAN-ADMIT APPROVED; effective after admission PR merge | [`MASTER_DASHBOARD_V2_OWNER_ADMISSION_OD_MD_PLAN_ADMIT_2026-12-10.md`](MASTER_DASHBOARD_V2_OWNER_ADMISSION_OD_MD_PLAN_ADMIT_2026-12-10.md) |
| PAD-EV-P7-PR1 | CONFIRMED_BRANCH | P7-PR1 historical schema expand + contracts (P7-HIS-01, P7-MIG-01/02); feature PR open | [`P7_PR1_HISTORICAL_SCHEMA_2026-12-16.md`](P7_PR1_HISTORICAL_SCHEMA_2026-12-16.md) |

## Supporting flat memos (non-authoritative)

- `architecture/MASTER_ADMIN_OBSERVABILITY_ARCHITECTURE_2026-07-26.md`
- `architecture/MASTER_ADMIN_ALERTMANAGER_2026-07-26.md`
- `docs/remediation/alertmanager.md`