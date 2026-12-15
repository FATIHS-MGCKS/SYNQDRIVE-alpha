# STI-P2 — Risk and blocker register

| ID | Type | Description | Mitigation | Owner |
|----|------|-------------|------------|-------|
| BLK-CI-P2B5-PRED | Resolved | #2728 head P2B.5 run `49463443126` **success** (see admission append) | N/A | — |
| BLK-CI-P2B5-2730 | Monitor | PR #2730 P2B.5 on run `49473637873` | Wait for success before merge | CI |
| BLK-CI-I18N-AUTH | Risk | i18n Authority Protection workflow startup_failure on #2728 head | Confirm whether mandatory for billing planning; treat as investigate | CI |
| RISK-LOOP | Financial | Webhook/outbox loop unverified in prod (F002) | Origin gate in PR-003 | STI |
| RISK-DISC-RENEW | Financial | Renewal charge if discount sync fails | SUB hold + preview verification (not flag-only) | STI+SUB |
| RISK-OPD03 | Policy | Unsupported discount mapping | Fail-closed | Owner mapping table |
| RISK-OPD04 | Gate | Prod catalog activation | No prod sync until authorized | Owner |
| RISK-TESTMODE | Authorization | Test Mode writes need Owner auth | PR-024 gated | Owner |
| RISK-IAM | Security | Financial permission drift (F028) | IAM peer review only | IAM |
| RISK-BOUNDARY | Scope | Entitlements (F026) outside STI | Document boundary | SUB |

## Open policy dispositions preserved

- **OPD-03:** Validated mappings only
- **OPD-04:** Planning not blocked; prod activation blocked
- **OPD-05:** KPI authority unchanged
- Numeric free-license limits: fail-closed SUB/IAM