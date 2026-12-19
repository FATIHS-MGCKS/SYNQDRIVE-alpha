# HM-P7 CI harness inventory

| Surface | Command / gate | Phase |
|---------|----------------|-------|
| P2–P6 HM PG matrix | `backend/scripts/test/vo5b-vehicle-onboarding-postgres-ci.sh` | VO-5B workflow + full cert |
| P7 commercial PG | `npm run test:high-mobility:p7-commercial:postgres` | VO-5B (env `HM_P7_COMMERCIAL_PG=1`) |
| P7 regression pins | `npm run test:high-mobility:p7-regression-matrix:unit` | VO-5B + backend cert |
| Webhook F-028 unit | `npm run test:high-mobility:p7-webhook-ci-gate:unit` | VO-5B |
| Webhook F-028 PG | `npm run test:high-mobility:p7-webhook-delivery:postgres` | VO-5B (`HM_P2B_WEBHOOK_DELIVERY_POSTGRES=1`) |
| Billing fixtures BI-04 | `npm run test:high-mobility:p7-billing-fixture:contract` (fixture `livemode:false`; full `billing-sandbox-matrix` remains Billing CI) | VO-5B |
| Credentialed gate F-013 | `npm run test:high-mobility:p7-credentialed-harness:contract` | VO-5B |
| MA hub F-020 Playwright | `frontend/e2e/master-connected-vehicles-hub-p7.spec.ts` | `GATE_FRONTEND_DASHBOARD` |
| P6 hub Vitest baseline | `connected-vehicles-hub-p6-sections.test.tsx` | Frontend cert Vitest bundle |

Misuse detection: pinned manifest unit tests fail when scripts are removed from `package.json` or `vo5b-vehicle-onboarding-postgres-ci.sh`.