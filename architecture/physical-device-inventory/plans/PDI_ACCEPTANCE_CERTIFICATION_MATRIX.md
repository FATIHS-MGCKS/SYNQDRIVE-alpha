# PDI — Acceptance and certification matrix

Commands discovered from repository conventions — **run on PR HEAD** unless noted.

## Global gates (every implementation PR)

| Gate | Command / CI job |
|------|------------------|
| Module registry | `bash architecture/scripts/validate-module-registry.sh` |
| Backend cert | CI `Backend certification matrix` |
| Frontend cert | CI `Frontend certification` |
| Playwright | CI `Playwright certification` when FE touched |
| i18n | `cd frontend && npm run i18n:check` |
| DSRG graph | CI job (not local skip) |

## Phase P3

| Scenario | Type | Command |
|----------|------|---------|
| F-008 fresh/stale/boundary mirror | Boundary | `cd backend && npm test -- pdi-identity-monitoring.service.spec.ts` |
| List pagination stable sort | Positive | module integration + manual API test |
| Vehicle/org projection present | Positive | service unit tests |
| PDI-T-303 baseline omission (list/detail/monitoring/history) | Negative | no `licensePlate` or plate-derived display fields on **P3 PR HEAD** before merge |

## Phase P4

| Scenario | Type | Evidence |
|----------|------|----------|
| Plate omitted without IAM | Negative | serializer unit tests |
| Intel without step-up | Negative | `pdi-master-intelligence-read.controller.security.spec.ts` |
| Intel with valid step-up | Positive | iam-mfa pattern tests |
| Install search bounded | Positive | new endpoint integration test |
| Direct bad vehicleId install | Negative | mutation service test |
| Write flags off | Negative | existing controller security spec |
| IDOR deviceId | Negative | security negative suite |

## Phase P5–P6

| Scenario | Type | Evidence |
|----------|------|----------|
| Unified hub no tabs | Parity | Playwright + checklist |
| Pagination UI | Positive | Playwright |
| Drawer focus trap | a11y | Playwright/axe |
| Audit enums localized | i18n | Vitest + i18n:check |
| Mobile viewport | Responsive | Playwright 375px |
| No listAll(300) | Negative | grep CI on FE |

## Phase P7

| Scenario | Type | Evidence |
|----------|------|----------|
| Provider firewall | Regression | existing PDI firewall tests |
| VDC boundary | Regression | no import physical-device-evidence writes |
| Feature parity | Checklist | [`PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md`](../evidence/PDI_P1_FEATURE_PARITY_TARGET_MATRIX.md) |
| Nine locales | i18n | i18n:check + key audit |

See also [`../evidence/PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md`](../evidence/PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md) negative design (documentation source).