# Billing pricebook external CUTOVER-503 barrier (nginx)

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| Purpose | Enforce HTTP **503** `PRICEBOOK_MUTATIONS_DRAINING` **before** new application binaries are live (production class `1f8e091…`) |
| Production mutations | **None** (repository + operator scripts only) |

## Artifacts

| Artifact | Path |
|----------|------|
| Nginx snippet | `backend/scripts/ops/billing-pricebook-cutover-external-barrier.conf.snippet` |
| Enable | `backend/scripts/ops/billing-pricebook-cutover-external-barrier-enable.sh` |
| Disable | `backend/scripts/ops/billing-pricebook-cutover-external-barrier-disable.sh` |
| Verify | `backend/scripts/ops/billing-pricebook-cutover-external-barrier-verify.sh` |
| HTTP path manifest | `backend/scripts/ops/billing-pricebook-cutover-mutation-http-paths.manifest` |

## Operator sequence (Phase 1)

1. Set `BILLING_PRICEBOOK_MUTATIONS_DRAINING=true` in `/opt/synqdrive/shared/backend.env` (still required for in-app guard after new code is live).
2. **Before** deploying new code: `sudo bash /opt/synqdrive/current/backend/scripts/ops/billing-pricebook-cutover-external-barrier-enable.sh`
3. `bash .../billing-pricebook-cutover-external-barrier-verify.sh` — expect HTTP 503 + JSON code `PRICEBOOK_MUTATIONS_DRAINING` + `Retry-After`.
4. After Phase 7: `sudo bash .../billing-pricebook-cutover-external-barrier-disable.sh`

## Note on proxy includes

The snippet references `/etc/nginx/snippets/synqdrive-proxy-common.conf` for non-mutating requests. Adjust to match the live Hostinger site layout if the include path differs; the **503 return blocks** are authoritative for mutations.