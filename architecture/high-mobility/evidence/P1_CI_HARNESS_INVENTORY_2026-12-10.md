# HM-P1 CI and test harness inventory

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 4 |
| **Purpose** | Baseline for P7 certification planning (no new CI jobs in P1) |

## Existing backend tests (representative)

| Pattern | Location |
|---------|----------|
| HM module unit specs | `backend/src/modules/high-mobility/**/*.spec.ts` |
| Tenant access policy | covered in HM policy specs |
| Vehicle onboarding V2B harness | `backend/` vehicle-onboarding postgres suites (not HM-specific cert) |

## Gaps (HM-F-013, HM-F-028)

| Gap | Target phase |
|-----|--------------|
| Credentialed HM sandbox integration | HM-P7 (opt-in secrets) + P8-D execution |
| Webhook signature/delivery regression | HM-P2 implementation + HM-P7 suite |
| Master FE HM view tests | HM-P7 (HM-F-020) |

## Repository validators (mandatory on HM PRs)

```bash
bash architecture/high-mobility/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
```

## Release compatibility

| Consumer | HM-P1 impact |
|----------|----------------|
| Nest boot / CI gate | Docs-only PR — no runtime delta |
| i18n check | No new keys in P1 |
| Module registry | HM row `AUDIT_IN_PROGRESS` — metadata unchanged in P1 |