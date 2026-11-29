# Platform Admin — audit manifest

| Field | Value |
|-------|-------|
| **MODULE** | Platform Admin |
| **MODULE_SLUG** | `platform-admin` |
| **AUDIT_STARTED_AT** | 2026-11-29T16:45:00Z (P0 read-only) · authority artifacts 2026-11-29T17:00:00Z |
| **AUDIT_COMPLETED_AT** | 2026-11-29T17:10:00Z (Gate A repository + bounded Production) |
| **REGISTRY_STATUS_AT_START** | `NOT_STARTED` |
| **REGISTRY_STATUS_AT_END** | `AUDIT_IN_PROGRESS` |
| **REPOSITORY** | FATIHS-MGCKS/SYNQDRIVE-alpha |
| **REPO_BASE_BRANCH** | `main` |
| **ORIGIN_MAIN_SHA** | `aa1e105e9d85ddec1077038b60cc5dea843c4d39` |
| **AUDIT_BRANCH_SHA** | (set at PR merge — bootstrap branch `cursor/platform-admin-p1-authority-bootstrap-90d9`) |
| **PRODUCTION_AUDITED_AT** | 2026-11-29T16:56:00Z |
| **PRODUCTION_ACCESS** | `VERIFIED_READ_ONLY` |
| **PRODUCTION_RELEASE_SHA** | `e8c2422064309501dc31685ddca4ab16966b3cea` |
| **PRODUCTION_RELEASE_PATH** | `/opt/synqdrive/releases/20261128120347_v4994` |
| **REPO_PRODUCTION_DRIFT** | Production **48 commits behind** `origin/main`; platform-admin **status paths unchanged** between release and main (security-governance test harness only on main) |
| **RUNTIME_FOOTPRINT** | Backend HTTP (`/admin/*`), frontend Master surfaces, Postgres billing/DIMO poll history, Redis queues + scheduler lease, Prometheus/Alertmanager host probes, backup textfile |
| **AUDIT_MODE** | `READ_ONLY` |
| **VALIDATION_STATUS** | Graph validator + central registry validator (pending CI on PR) |
| **REMAINING_LIMITATIONS** | No `AUTHORITY_ACTIVE` promotion; OD2–OD9 largely `PROPOSED_ONLY`; PR #2547 not audited as canonical |

## Audit-coverage matrix

| Surface | Evidence | Result | Limitation |
|---------|----------|--------|------------|
| Repository `platform-admin` module | File inventory, controllers, services | COMPLETE | Foreign-hosted capabilities noted |
| Repository `observability` queue/metrics | Source read | COMPLETE | No separate authority |
| Repository `health` readiness | Source read | COMPLETE | Not inventoried separately |
| Frontend dashboard/sidebar | Source read | COMPLETE | UI authority separate |
| Production release SHA/path | SSH read | CONFIRMED | |
| Production `/health/readiness` ×2 | curl 3001/3002 | CONFIRMED ok; scheduler LEADER/FOLLOWER | No timestamp in DTO |
| Production Prometheus `up` | query API | CONFIRMED both backend targets up | |
| Production Alertmanager active | v2 API | CONFIRMED active alerts incl. IAM critical | Not wired to dashboard overall |
| Production backup textfile | file read | CONFIRMED gauge present; ~14.7h age at audit | Offsite/restore unknown |
| Production Postgres aggregates | read-only SQL via sudo grep `DATABASE_URL` | CONFIRMED | No PII export; bounded counts only |
| Production Redis | PING, key count | CONFIRMED PONG | Scheduler lease key name verified in repo, not probed with secret ACL detail |
| PR #2547 status contract | Diff vs main | DOCUMENTED as **proposed** only | Not canonical |