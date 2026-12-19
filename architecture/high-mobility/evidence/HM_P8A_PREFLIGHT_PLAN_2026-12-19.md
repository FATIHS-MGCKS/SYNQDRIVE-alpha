# HM-P8-A — read-only preflight plan (docs-only)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_HIGH_MOBILITY_HM_P8A_READ_ONLY_PREFLIGHT` |
| **Admission** | [`HM_AUTONOMOUS_EXECUTION_MATRIX.md`](../plans/HM_AUTONOMOUS_EXECUTION_MATRIX.md) — **DOCS_ONLY_RELEASE_PREPARATION_AUTHORIZED** after HM-P7 exit |
| **Plan authority** | [`HM_MASTER_IMPLEMENTATION_PLAN.md`](../plans/HM_MASTER_IMPLEMENTATION_PLAN.md) §4 HM-P8-A |
| **Prerequisite** | **`HM-P7_PHASE_EXIT=YES`** — [`HM_P7_PHASE_EXIT_2026-12-19.md`](HM_P7_PHASE_EXIT_2026-12-19.md) on `main` ([#2836](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2836) squash `aee4dc8cf30df0fdd264b90ab0c79892b017880a`) |
| **Repository certification baseline** | P7 implementation `35466fb6714ed298d51337a12862dd53a323e579` ([#2830](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2830)); P7 cert HEAD `4a616cd4c1a062600ee2d5d1dd0e26f6284d72e8` (105/105 integrated CI) |
| **VO cutover policy (read-only reference)** | `VO-DEC-OWN-5B` — [`V2B_PR8_DIRECT_CUTOVER_POLICY_2026-11-24.md`](../../vehicle-onboarding/evidence/V2B_PR8_DIRECT_CUTOVER_POLICY_2026-11-24.md) |
| **Status** | **DOCS COMPLETE** — repository preflight **specification only**; **no server access**; **no production claim** |

---

## Purpose

Prepare the operational checklist Owner-gated HM-P8-B/C/D will consume. This artifact satisfies master-plan § HM-P8-A bullets without mutating infrastructure, deploying, or invoking HM/Stripe provider APIs.

**Does not authorize:** P8-B read-only audit, P8-C controlled release, P8-D simulator E2E, production SSH, flag arm, worker restart, queue replay, or credentialed claims.

---

## Step 1 — Release baseline and delta

| Concept | Repository value (2026-12-19) | Production value |
|---------|-------------------------------|------------------|
| `VERIFIED_MAIN_SHA` (post P7 exit) | `aee4dc8cf30df0fdd264b90ab0c79892b017880a` | **`UNKNOWN`** until P8-B |
| `RELEASE_CANDIDATE_SHA` (nominal HM tree) | Same as Owner-selected `SYNQDRIVE_REQUESTED_DEPLOY_SHA` at P8-C | **`UNKNOWN`** until P8-B |
| `ACTUAL_RUNNING_SHA` | N/A in P8-A | Read via DSRG §C when P8-B authorized |
| HM-P1 … P7 repository slices | Merged per [`HM_P7_PHASE_EXIT_2026-12-19.md`](HM_P7_PHASE_EXIT_2026-12-19.md) | — |

### Delta procedure (execute at P8-C authorization)

1. Record `ACTUAL_RUNNING_SHA` from VPS (`git -C "$(readlink -f /opt/synqdrive/current)" rev-parse HEAD`).
2. Set `SYNQDRIVE_REQUESTED_DEPLOY_SHA` to the **exact 40-character** commit Owner authorized (not “latest main” by default).
3. Compute `git log --oneline ${ACTUAL_RUNNING_SHA}..${SYNQDRIVE_REQUESTED_DEPLOY_SHA}` and attach to the release record.
4. Run **coupled-release detection** (Step 2) before any deploy approval.

### CI/build gate on release SHA

| Check | P8-A status | P8-C requirement |
|-------|-------------|------------------|
| GitHub **CI gate (all critical jobs)** success on `SYNQDRIVE_REQUESTED_DEPLOY_SHA` | **Repository policy** — P7 proved harness on implementation cert | **MANDATORY** per [`PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](../../dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md) |
| `bash backend/scripts/test/production-database-guard-bootstrap-dry-run.sh` on candidate | Runnable locally/CI | **MANDATORY** before migrate on VPS |
| HM P7 commercial manifest / VO-5B scripts | Wired on `main` @ P7 — [`HM_P7_CI_HARNESS_INVENTORY_2026-12-19.md`](HM_P7_CI_HARNESS_INVENTORY_2026-12-19.md) | Re-run subset if HM-touched paths in delta |

---

## Step 2 — Coupled-release detection (block unapproved bundle deploy)

**Policy:** If unrelated workstreams landed on `main` between production SHA and release SHA, **HOLD** until Owner explicitly approves a **coupled release** or selects a narrower SHA.

| Path prefix / signal | Owner module | Coupling risk if in delta without approval |
|--------------------|--------------|--------------------------------------------|
| `architecture/billing-saas/`, `backend/src/modules/billing/`, Stripe webhooks | Billing SaaS | Commercial side effects, pricebook/mode |
| `backend/src/modules/iam/`, Clerk/MFA surfaces | IAM | Auth boundary |
| `frontend/src/master/`, Master Dashboard cert manifests | Master Dashboard | Integrated cert / deploy scope |
| `backend/prisma/migrations/` | Platform | Schema drift |
| Unrelated `VEHICLE_REGISTRATION_*` flag changes | Vehicle Onboarding | Routing cutover coupling |
| HM paths (`backend/src/modules/high-mobility/`, `architecture/high-mobility/`) | High Mobility | **In scope** for HM-P8 |

**Classifier (repository):**

```bash
# Example — replace SHAs after P8-B records production baseline
git diff --name-only "${ACTUAL_RUNNING_SHA}" "${SYNQDRIVE_REQUESTED_DEPLOY_SHA}" \
  | sort -u > /tmp/release-delta-paths.txt
```

Review against table above; document **APPROVED_COUPLED** or **REJECTED_DECOUPLE** in Owner release attestation (P8-C precursor).

---

## Step 3 — Database migration, backup, rollback

**P8-A execution:** `NOT_EXECUTED` (no production DB).

| Topic | Repository assessment | Operator action (P8-C only) |
|-------|----------------------|-----------------------------|
| Pending migrations | Inspect `backend/prisma/migrations/` on `RELEASE_CANDIDATE_SHA`; compare to P7 baseline | `npx prisma migrate status` read-only on production when authorized |
| Backup | — | `vps-deploy-release.sh` performs DB backup before migrate ([DSRG runbook](../../dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md) §D) |
| Forward recovery | — | Follow deploy script rollback hooks; [`ROLLBACK_AND_CONTAINMENT.md`](../../dsrg/ROLLBACK_AND_CONTAINMENT.md) Class B |
| Destructive HM data ops | **Denied** in P8 | No destructive wipe of HM stream/health history without separate Owner scope |
| Production DB guard | `backend/scripts/ops/contracts/production-database-guard-bundle.manifest*` | CI dry-run mandatory |

**Rollback (application release):** redeploy prior known-good `SYNQDRIVE_REQUESTED_DEPLOY_SHA` or invoke `vps-rollback-production-release.sh` per DSRG — **not** a substitute for HM routing flag rollback (VO Step 8 in [`V2B_PR9A_DIRECT_PRODUCTION_READINESS_2026-11-24.md`](../../vehicle-onboarding/evidence/V2B_PR9A_DIRECT_PRODUCTION_READINESS_2026-11-24.md)).

---

## Step 4 — Configuration transition (credentials redacted)

Document **names only** in git; values live in VPS `backend.env` / secret store.

### 4.1 HM environment mode (F-001 / F-002 / HM-H-002)

| Variable family | Target for P8-D simulator scope | Production audit (P8-B) |
|-----------------|--------------------------------|------------------------|
| `HM_APP_*` (unified app, NC-01) | `HM_APP_ENV=sandbox` when unified path armed | Record actual `ENV` per container **without** printing secrets |
| `HM_HEALTH_APP_ENV` / `HM_TELEMETRY_APP_ENV` | **sandbox** for simulator; dual-container still in tree | Verify **not** unintended `live` on shared DB without fences |
| `HM_CONFIG_VALIDATION_FAIL_CLOSED` | Per P2 contract | Confirm fail-closed in production when armed |

**Placeholder table (no values in git):**

| Key | Role |
|-----|------|
| `HM_APP_CLIENT_ID` / `HM_APP_CLIENT_SECRET` / `HM_APP_WEBHOOK_SECRET` | Unified OAuth + webhook HMAC |
| `HM_HEALTH_APP_CLIENT_ID` / `*_SECRET` / `*_WEBHOOK_SECRET` | Health REST |
| `HM_TELEMETRY_APP_CLIENT_ID` / … | Telemetry REST |
| `HM_*_MQTT_*` + cert paths | MQTT V2 mutual TLS per app |
| `HM_VW_GROUP_CUSTOMER_NAME` | VW clearance tag |

### 4.2 Single-app vs dual-container transition (F-009)

| State | P8-A expectation |
|-------|------------------|
| Repository | P2–P7 proved single-app feasibility; dual-container keys remain for backward compatibility |
| P8-C | Owner documents which container credentials are **active** on production before simulator tests |
| P8-D | One **configured sandbox app** per master plan — no second live app without Owner approval |

### 4.3 Vehicle Onboarding flags (VO; documentation only)

| Flag | P8-A documented target | Arm in P8-A? |
|------|------------------------|--------------|
| `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` | Owner-gated ON only after deploy + activation authorization | **NO** |
| `VEHICLE_REGISTRATION_CONVERGENCE_SHADOW_COMPARE` | OFF — not a cutover prerequisite | **NO** |
| `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` | NOT armable | **NO** |

### 4.4 Stripe (Billing boundary)

| Check | P8-A |
|-------|------|
| Stripe **TEST** vs **LIVE** mode on production | **UNKNOWN** — verify in P8-B; **HOLD** if LIVE or unknown for simulator scope |
| Repository fixture contract | [`HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md`](HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md) — `livemode:false` in CI |

---

## Step 5 — Affected modules and repository contracts

| Module / authority | HM-P8 relevance | P8-A touch |
|--------------------|-----------------|------------|
| High Mobility Integration | Primary — fleet, MQTT, webhooks, registration integration | Evidence + gates |
| Vehicle Onboarding | Canonical activation, exclusivity, legacy cohort | VO-DEC-OWN-5B gates |
| Billing SaaS | Activation quantity, Stripe TEST | Read-only prerequisite; no policy edits |
| Master Dashboard | Connected Vehicles hub, P7 Playwright harness | Regression in deploy delta |
| DIMO integration | Unchanged actions preserved | No HM-P8 mutation in P8-A |

**Repository contract entrypoints (reuse — do not duplicate harnesses):**

- P7 commercial PG — `hm-p7-commercial.manifest.ts`, scripts in [`HM_P7_IMPLEMENTATION_2026-12-19.md`](HM_P7_IMPLEMENTATION_2026-12-19.md)
- VO-5B PostgreSQL matrices — P3E/P7 wiring
- Credentialed opt-in — [`HM_P7_CREDENTIALED_HARNESS_GATE.md`](HM_P7_CREDENTIALED_HARNESS_GATE.md) (F-013; **not** routine CI)

---

## Step 6 — Immutable test scope (org / case / VIN)

**Status:** `OWNER_TO_SPECIFY` before P8-D execution.

| Field | Specification |
|-------|----------------|
| Test organization ID(s) | Single disposable org preferred; **no** cross-tenant tests |
| HM virtual VIN allowlist | Official **free** HM simulator vehicles only (P8-D) |
| Registration cases | Pre-created VO cases or create-under-test with cleanup plan |
| Production fleet | **Out of scope** for simulator certification |
| Billing test customer | Stripe TEST objects only |

Record exact IDs in **operator evidence pack** (not committed); reference allowlist hash in P8-D attestation.

---

## Step 7 — Side-effect allowlist and cleanup

### Allowed (only when P8-B/C/D separately authorized)

| Operation | Phase | Guard |
|-----------|-------|-------|
| Read-only SSH / health / `prisma migrate status` | P8-B | DSRG read-only default |
| Deploy exact SHA + migrate + rolling replicas | P8-C | `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` + CI gate |
| HM simulator OAuth, virtual vehicle link, MQTT/webhook receive | P8-D | Sandbox app + TEST Stripe |
| Stripe TEST charges/invoices for test org | P8-D | Verified `livemode:false` |

### Denied (all P8-A through P8-D unless new Owner scope)

| Operation | Reason |
|-----------|--------|
| Paid HM / live OEM fleet mutations | Master plan |
| Stripe LIVE | HOLD trigger |
| Org-wide offboarding DELETE to HM | F-014 |
| Queue replay / worker mutation without runbook | DSRG |
| Auto-apply AI upload / OCR | Product rule |

### Cleanup (P8-D)

- Disconnect/offboard test vehicles via **normal lifecycle** where approved.
- Preserve webhook/delivery evidence tables for attestation; **no** destructive history wipe.
- Remove transient Stripe TEST objects per Billing hygiene when documented.

---

## Step 8 — VO-DEC-OWN-5B ten release gates (HM preflight mapping)

Adapted from [`V2B_PR8_DIRECT_CUTOVER_POLICY_2026-11-24.md`](../../vehicle-onboarding/evidence/V2B_PR8_DIRECT_CUTOVER_POLICY_2026-11-24.md). **P8-A column = repository/docs only.**

| # | Gate | P8-A | P8-B | P8-C | P8-D |
|---|------|------|------|------|------|
| 1 | Verify exact production and release SHA | Spec only | **Execute** | **Execute** | Verify post-deploy |
| 2 | CI/build green on release SHA | Policy recorded | Confirm on recorded SHA | **Mandatory** | — |
| 3 | Migration compatibility | Inventory migrations on main | `migrate status` | Backup + migrate | Post-migrate check |
| 4 | Read-only legacy fleet inventory (OWN-6) | SQL spec: [`V2B_PR9A_LEGACY_FLEET_INVENTORY_QUERIES.sql`](../../vehicle-onboarding/evidence/V2B_PR9A_LEGACY_FLEET_INVENTORY_QUERIES.sql) | **Execute** | — | — |
| 5 | Registration/billing invariants (PG03/05) | **MET** @ P7 repository | Re-verify runtime lag | Monitor outbox | Simulator activation billing |
| 6 | Both replica configs consistent | Spec | **Execute** | **Execute** | Post-cutover |
| 7 | Routing rollback procedure documented | [`V2B_PR9A` Step 8](../../vehicle-onboarding/evidence/V2B_PR9A_DIRECT_PRODUCTION_READINESS_2026-11-24.md) | Confirm | **Execute** if needed | — |
| 8 | Owner deploy + activation authorization | **NO** | **NO** | **Required** | Simulator scope in same attestation |
| 9 | Controlled cutover (deploy + flags) | **NO** | **NO** | **Execute** | — |
| 10 | Targeted production smoke | Spec: PR9A Step 7 + HM P8-D matrix | — | Optional pre-simulator | **Execute** simulator matrix |

**Immediate HOLD triggers:** registration failure, DB integrity failure, billing anomaly, replica flag mismatch, Stripe LIVE/unknown, legacy cohort unresolved, unapproved coupled release, missing P8 authorization.

---

## Step 9 — F-023 (VO PR9A readiness) prerequisite checklist

**Finding:** HM-F-023 — V2B PR9A readiness **not executed** on production. **P8-A closes repository prep only.**

| V2B PR9A step | HM-P8-A disposition |
|---------------|---------------------|
| Step 1 Release baseline | **PARTIAL** — repository SHAs recorded above; production SHA **OPEN** (P8-B) |
| Step 2 Runtime contract | **MET** in repository @ P7 |
| Step 3 Migration compatibility | **DOCUMENTED** — pending production `migrate status` |
| Step 4 Production preflight reads | **SPEC READY** — [`PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](../../dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md) §C |
| Step 5 Legacy fleet inventory | **NOT_EXECUTED** — queries linked |
| Step 6 Cutover runbook | **DOCUMENTED** — flag policy only |
| Step 7 Production smoke | **NOT_EXECUTED** — HM P8-D supersedes for simulator track |
| Step 8 Rollback | **DOCUMENTED** |
| Step 9 Authorization package | **`PRODUCTION_*_AUTHORIZED=NO`** |

**F-023 closure contract:** remains **`OPEN`** until P8-B/C complete ten gates with recorded production evidence — not claimed in P8-A.

---

## Step 10 — Stop conditions and reporting

### Stop conditions (do not proceed to next P8 sub-phase)

- Any HOLD trigger in Step 8.
- F-013 credentialed proof attempted without opt-in gate.
- Billing prerequisite regression vs [`HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md`](HM_P7_BILLING_PREREQUISITE_CHECK_2026-12-19.md).
- HM-F-012 production audit missing when claiming P8-B complete.
- Attempt to certify `HM_SANDBOX_CERTIFIED` / `AUTHORITY_ACTIVE` from docs-only work.

### Evidence pack paths (no secrets in git)

| Artifact | Path |
|----------|------|
| This preflight plan | `architecture/high-mobility/evidence/HM_P8A_PREFLIGHT_PLAN_2026-12-19.md` |
| P8-A completion attestation | `architecture/high-mobility/evidence/HM_P8A_PREFLIGHT_COMPLETION_2026-12-19.md` |
| P7 repository certification | `architecture/high-mobility/evidence/HM_P7_PHASE_EXIT_2026-12-19.md` |
| DSRG deploy / rollback | `architecture/dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`, `ROLLBACK_AND_CONTAINMENT.md` |
| VO direct cutover policy | `architecture/vehicle-onboarding/evidence/V2B_PR8_DIRECT_CUTOVER_POLICY_2026-11-24.md` |
| Operator session logs / screenshots | **Out of repo** — attach to Owner attestation only |

### P8 vocabulary (forward)

| Term | Meaning after P8-A |
|------|-------------------|
| `HOLD` | Unsafe or unauthorized to proceed |
| `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` | Repository certified @ P7; operational gates closed |
| `DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION` | **Not claimable** until P8-C |
| `HM_SIMULATOR_CERTIFIED_WITHIN_DECLARED_SCOPE` | **Not claimable** until P8-D |

---

## Explicit denials (this artifact)

- No VPS SSH deploy, worker restart, queue replay, or HM provider API calls
- No claim of `DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION` or `HM_SIMULATOR_CERTIFIED_*`
- No substitution for P8-B read-only audit or P8-D simulator E2E
- No `PROGRESS_LEDGER.md` edits on feature branches (MCE fragment policy)

---

## Validators (P8-A PR)

| Command | Expected |
|---------|----------|
| `bash architecture/scripts/validate-module-registry.sh` | PASS |
| `bash architecture/high-mobility/scripts/validate-graph.sh` | PASS |
| `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only` | PASS |