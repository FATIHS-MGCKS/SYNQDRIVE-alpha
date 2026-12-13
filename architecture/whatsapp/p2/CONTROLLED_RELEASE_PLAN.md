# WBI P2 — Controlled release plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_RELEASE` (engineering release track within `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN`) |
| **Phase** | P2 — plan (documentation only) |
| **Deploy authority** | [`architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md`](../../dsrg/DEPLOYMENT_AUTHORIZATION.md) — `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` only on explicit Owner instruction |
| **Implementation** | **NOT AUTHORIZED** |
| **Cost** | **EUR 0 additional** platform cost; feature flags default **safe/off**

## 1. Purpose

Define how WBI P2 capabilities move from **merged code** → **runtime enabled** on the single production VPS, including **feature flags**, **RELEASE operation** checklist, and **rollback** — without equating merge with live Meta or tenant impact.

## 2. RELEASE operation (controlled enablement)

**RELEASE** is an **Operator + Coordinator** joint procedure **after** a deploy SHA is live and healthy. It is **not** a git merge.

| Step | Action | Responsible |
|------|--------|-------------|
| R1 | Confirm CI **CI gate (all critical jobs)** success on **exact** `REQUESTED_DEPLOY_SHA` | Coordinator |
| R2 | Deploy via `cloud-agent-deploy.sh` / `vps-deploy-release.sh` (Owner-authorized) | Coordinator |
| R3 | Public health `https://app.synqdrive.eu/api/v1/health` OK | Automated |
| R4 | Verify **SEC-G-*** and phase matrix rows for this release | Coordinator |
| R5 | Set feature flags per §3 (staging first if available; prod = single VPS) | Operator |
| R6 | Execute Meta external leg if webhooks touched ([`META_EXTERNAL_READINESS_REGISTER.md`](META_EXTERNAL_READINESS_REGISTER.md)) | Operator |
| R7 | Soak window (default 24h for webhook changes) | On-call |
| R8 | Append evidence + ledger row `DEPLOYED` / **not** `PRODUCTION_VERIFIED` until P-V complete | Coordinator |

## 3. Feature flags and configuration (target)

| Flag / config | Default (safe) | Enables | Phase |
|---------------|----------------|---------|-------|
| `WBI_GATEWAY_INGRESS_ENABLED` | `false` | Process Meta POST webhooks on central gateway | WBI-P4 |
| `WBI_GATEWAY_LEGACY_VERIFY` | `true` until cutover | Dual GET verify path | WBI-P4 transition |
| `WBI_PHONE_REGISTRY_STRICT` | `false` → `true` at cutover | INV-T2 enforcement + DB unique | WBI-P3 / WBI-P4 |
| `WBI_OUTBOX_DISPATCH_ENABLED` | `false` | Async send workers | WBI-P5 |
| `WBI_CC_PROJECTION_V1` | `false` ([`WBI-PARAM-007`](../p1/OPEN_PARAMETERS_REGISTER.md)) | CC projection (CC-01 before default-on) | WBI-P7 |
| `WHATSAPP_SIMULATE_ENABLED` | non-prod only | Simulate inbound; blocks not all sends today — document | Ops |
| `WBI_GLOBAL_CLOUD_CREDENTIAL_FALLBACK` | **`false` only** | PARAM-008 **DISABLED** — no approved window | — |
| Entitlement enforce | **on** when WBI-P4 train released | `addon.whatsapp` | WBI-P4 |

Per-org flags may mirror `OrgWhatsAppConfig.isActive` / future settings table — **no** hardcoded org IDs.

## 4. Release trains (suggested)

| Train | Contents | Preconditions |
|-------|----------|---------------|
| **RT-1** | Gateway dark + quarantine + unique index | SEC-G-01, G-DATA-004-01 |
| **RT-2** | Ingress on + Meta M-08 | SEC-G-02, M-06/M-08 |
| **RT-3** | Entitlement enforcement | SEC-G-03 |
| **RT-4** | Outbox workers | SEC-G-05, V-301–303 |
| **RT-5** | Config split migration | SEC-G-02, migration scripts |
| **RT-6** | CC projection default pilot | V-501/502, CC producer gate |
| **RT-7** | Meta ES / templates | M-09, M-10, G-META-01/02 |

Trains may ship as **multiple deploys**; each deploy gets its own R1–R8.

## 5. Rollback procedures

| Failure mode | Immediate action | Data / Meta |
|--------------|------------------|-------------|
| Cross-tenant attach suspected | `WBI_GATEWAY_INGRESS_ENABLED=false` | Investigate quarantine; no delete |
| Verify storm / 403 loop | Re-enable `WBI_GATEWAY_LEGACY_VERIFY`; revert Meta URL per runbook | Operator Meta console |
| Outbox poison messages | `WBI_OUTBOX_DISPATCH_ENABLED=false`; drain queue | Replay after fix |
| Entitlement false negatives | Feature flag bypass **not** allowed — hotfix code | — |
| Bad migration | Stop RT-5; read-through shim to `OrgWhatsAppConfig` | DB restore if needed (Owner) |

Rollback **does not** require reverting git if flags fail-closed; prefer flag off over emergency revert when possible.

## 6. WBI-P0-004 / P0-009 release hold

**RT-2** (production inbound) is **forbidden** when:

- Duplicate `phone_number_id` query non-empty on production, or
- V-105/V-403 failing on deployed SHA, or
- `WBI_PHONE_REGISTRY_STRICT` would be `true` without unique constraint applied.

## 7. Monitoring (minimum)

| Signal | Source | Alert |
|--------|--------|-------|
| Quarantine queue depth | App metrics | Spike post RT-2 |
| Webhook 4xx/5xx | Edge / app logs | Sustained error rate |
| DLQ length | Worker metrics | RT-4 |
| Uncertain dispatch count | DB / job | RT-4 |

## 8. Lifecycle labels (honest reporting)

| Claim | Requires |
|-------|----------|
| **MERGED** | PR on `main` |
| **DEPLOYED** | R2 + R3 |
| **RELEASED** (feature sense) | R5 flags on for stated scope |
| **PRODUCTION_VERIFIED** | P-V rows + soak + security gates |

## 9. Traceability

| Document | Role |
|----------|------|
| [`DATA_MIGRATION_AND_CUTOVER_PLAN.md`](DATA_MIGRATION_AND_CUTOVER_PLAN.md) | Data steps before RT-2/RT-5 |
| [`VERIFICATION_AND_REGRESSION_MATRIX.md`](VERIFICATION_AND_REGRESSION_MATRIX.md) | Evidence before RELEASE |
| [`SECURITY_AND_COMPLIANCE_GATE_REGISTER.md`](SECURITY_AND_COMPLIANCE_GATE_REGISTER.md) | SEC-G holds |

## 10. Implementation authorization

RELEASE procedures may be executed only with Owner deploy authorization; this plan does not grant deploy or flag mutation rights to autonomous agents by default ([`PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md)).