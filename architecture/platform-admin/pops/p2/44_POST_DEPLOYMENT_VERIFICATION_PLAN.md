# POPS-P2 — Post-deployment verification plan (POPS-RELEASE.1)

**Trigger:** Successful `vps-deploy-release.sh` with `SYNQDRIVE_REQUESTED_DEPLOY_SHA` matching POPS release candidate.

## Immediate checks (T+0–30 min)

| Check | Method | Pass criteria |
|-------|--------|---------------|
| Public health | `GET https://app.synqdrive.eu/api/v1/health` | 200, version matches SHA |
| Master Admin MFA path | Authenticated smoke (Owner or scripted) | 200 on platform-ops overview |
| Incident list API | Internal read with ops permission | Non-empty or valid empty schema |
| Legacy projection flag | Config attestation | Expected state per cutover checklist |
| Billing ingestion | Billing bilateral synthetic org | No duplicate storm; KPI row stable |

## Short window (T+24h)

- Monitor error rate on `platform-admin` routes (< baseline + agreed threshold).
- Verify retention worker did not run destructively (dry-run metric).
- Grafana deeplink sample (POPS-P9.2) — read-only navigation.

## Evidence package

Attach to POPS-P13.2 terminal bundle:

- Deploy run URL + SHA
- Health check log
- Screenshot or HAR of five-tab IA (scenario 24)
- Bilateral sign-off references

## Rollforward / rollback

- Rollback not automatic — forward-fix per `33_` and DSRG.
- If REL-02/03 fail post-deploy, re-enable legacy projection flag and open incident Sev-1 runbook (POPS-P8.1 content).