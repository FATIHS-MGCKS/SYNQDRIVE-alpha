# PDI — Production handoff (PDI-P0-F-016 / OD-PDI-005)

**Task:** PDI-T-801 (handoff only) · **Status:** **NOT_STARTED** · **Mode:** documentation — **no** production VPS access in P8 closeout

This document satisfies the admitted plan requirement to hand off production read-only verification as a **separate authorized operation**. It does **not** claim `PRODUCTION_VERIFIED`, deploy, or write-flag activation.

## Repository certification boundary

| Term | P8 closeout state |
|------|-------------------|
| [`CERTIFIED_REPOSITORY_SCOPE`](../plans/PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md) | Claimed only after PDI-PR-008 merge + independent final review **PASS** + exact-HEAD CI |
| `PRODUCTION_VERIFIED` | **NOT_STARTED** |
| Registry `AUTHORITY_ACTIVE` | **DENIED** until production read-only gate (OD-PDI-005) |
| Physical writes on VPS | **DEFAULT_OFF** (`PHYSICAL_DEVICE_INVENTORY_*` env gates) |

## Pre-handoff repository state (@ `e85b38d9fe53a39b92290c3994d098a3b701bbf2`)

- All **nine** admitted implementation PR scopes **merged** through PDI-PR-007-CERT ([#2882](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2882)).
- Master Admin surface: unified hub + DetailDrawer + P7 Playwright scenarios (local/evidence; see CI deferral below).
- Intelligence reads: Nest `MasterAdminMfaGuard` + `MASTER_AUDIT_EXPORT` step-up wired — **GA certification** still requires IAM **formal attestation** (`DEPENDENCY_HOLD` per lifecycle defs).
- License plates: default-deny on PDI read JSON via serializer; IAM plate grant path **not** attested for GA (`PDI-TD-IAM-PLATE-001` monitoring).

## Operator checklist (future read-only audit)

Follow [`PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md`](PDI_P1_PRODUCTION_EVIDENCE_REQUIREMENTS.md) and [`PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](../../dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md).

1. Owner authorizes read-only VPS access (no deploy unless separately instructed).
2. Record deployed git SHA from `/api/v1/health`.
3. Document `PHYSICAL_DEVICE_INVENTORY_P1B1_WRITES_ENABLED` / `P1B2_*` effective values.
4. Sample inventory counts and INSTALLED assignment consistency (read-only).
5. Black-box deny non–Master Admin routes to PDI APIs.
6. Capture API field minimization sample (redact plate/PII per policy).
7. Append results to [`PRODUCTION_BASELINE.md`](PRODUCTION_BASELINE.md) — do not rewrite history.

## Known limitations carried into production planning

| ID | Topic | Repository state | Production implication |
|----|-------|------------------|-------------------------|
| **L-INTEL-IAM** | Intelligence MFA policy | Step-up wired; IAM formal attestation **outstanding** | Treat intel panel as **DEPENDENCY_HOLD** for compliance sign-off |
| **L-PLATE-IAM** | Plate visibility | Serializer default-deny | No operational “plates enabled” claim without IAM proof |
| **L-PLAYWRIGHT-MOCK** | P7 E2E | Playwright uses Master sidebar + API mocks (see P7 review F-04) | Production UI validation still needs real auth/backend pass or authorized staging |
| **DEFERRED_CI_WIRE** | P7 spec in GHA | Owner 2026-12-22: local Playwright + P7 evidence satisfies T-701 for #2882 merge; **CI workflow wire deferred** to P8 closeout evidence or follow-up Owner PR | GitHub `Playwright E2E` jobs do **not** execute `master-physical-device-inventory-p7-cert.spec.ts` as of merge `e85b38d9`. **This P8 PR does not edit** `.github/workflows/**` (no Owner workflow authorization in scope). Follow-up: separate PR or Owner instruction to add spec to an existing Playwright job matrix. |
| **L-A11Y-AXE** | Drawer focus / axe | Deferred from P6/P7 Playwright scope | Schedule FEUX a11y pass before GA if required |
| **L-HUB-FILTERS** | Drift / owner-platform filters | Page-local until list API supports query params | Operational filtering may differ from UI-only filters |

### Owner attestation reference (DEFERRED_CI_WIRE)

**Decision (2026-12-22):** Local Playwright execution plus [`PDI_P7_PR007_CERT_IMPLEMENTATION_EVIDENCE.md`](PDI_P7_PR007_CERT_IMPLEMENTATION_EVIDENCE.md) satisfies **PDI-T-701** for merge of PDI-PR-007. Wiring the P7 spec into GitHub Actions remains **deferred**; P7 write matrix forbade workflow edits on that PR. P8 closeout **records** the deferral; workflow mutation is **not** executed here without explicit Owner scope.

## Non-goals (this handoff)

- `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` or production deploy
- Enabling inventory write flags on Production
- Promoting module registry to `AUTHORITY_ACTIVE`
- Closing F-016 — handoff only