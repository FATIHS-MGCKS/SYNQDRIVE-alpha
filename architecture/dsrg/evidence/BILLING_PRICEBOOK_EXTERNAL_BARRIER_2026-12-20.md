# Billing pricebook external CUTOVER-503 barrier (nginx)

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| Purpose | Enforce HTTP **503** `PRICEBOOK_MUTATIONS_DRAINING` **before** new application binaries are live (production class `1f8e091…`) |
| Production mutations | **None** (repository + operator scripts only) |

> **Updated 2026-12-20 (bootstrap transition).** The original single-file snippet (mixed `map`/`location`, non-existent proxy include) is **SUPERSEDED** by the split http/server templates below; the original text is preserved at the end of this document. Full design, rehearsal scope and the VPS rehearsal checklist: [`BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md`](./BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md).

## Artifacts (current)

| Artifact | Path |
|----------|------|
| Barrier library | `backend/scripts/ops/lib/billing-pricebook-cutover-nginx-barrier.lib.sh` |
| http-context template (`map`) | `backend/scripts/ops/billing-pricebook-cutover-nginx-barrier.http.conf.tmpl` |
| server-context template (`if`/`return 503`/named location) | `backend/scripts/ops/billing-pricebook-cutover-nginx-barrier.server.conf.tmpl` |
| Enable / Verify / Disable | `backend/scripts/ops/billing-pricebook-cutover-external-barrier-{enable,verify,disable}.sh` (thin wrappers over the library) |
| HTTP path manifest | `backend/scripts/ops/billing-pricebook-cutover-mutation-http-paths.manifest` |
| Production layout fixture (verbatim, no secrets) | `backend/scripts/ops/fixtures/nginx-sites-enabled-synqdrive.production-2026-12-20.conf` |
| Real-nginx rehearsal | `backend/scripts/test/billing-pricebook-cutover-nginx-barrier-rehearsal.sh` |

## Operator sequence (current)

Run only through the hash-verified bootstrap entry (never from `/opt/synqdrive/current`):

```bash
sudo -n -H /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh barrier-on   # enable + verify on (auto-removes on failed verify)
sudo -n -H .../billing-cutover-entry.sh status
# end of window (after smoke): finish --smoke-ack YES   (disable + verify off, byte-exact site restore)
```

Standalone use (break-glass, same scripts from the verified tree): `billing-pricebook-cutover-external-barrier-{enable,verify on|off,disable}.sh`.

Behavior contract: mutating methods on covered paths (case-insensitive) → **503** JSON `PRICEBOOK_MUTATIONS_DRAINING` with `Retry-After`; GET/HEAD/OPTIONS and uncovered paths unchanged (`GET /api/v1/health` stays 200); the port-80 redirect server is untouched; removal restores the site byte-identically (sha256 compare, exit 5 on drift). After `disable` + `nginx -s reload`, graceful worker retirement may briefly keep returning **503** on covered mutations; `verify off` and the CI nginx rehearsal wait for consecutive non-503 / upstream **202** respectively (same retry knobs as enable-side verify).

## Historical (SUPERSEDED) — original 2026-12-20 morning text

| Artifact | Path |
|----------|------|
| Nginx snippet | `backend/scripts/ops/billing-pricebook-cutover-external-barrier.conf.snippet` (**removed**) |

The original snippet referenced `/etc/nginx/snippets/synqdrive-proxy-common.conf`, which does not exist on the Hostinger host, and mixed http-context `map` with server-context `location`; it could not pass `nginx -t` on the live layout (recorded contradiction, resolved by the split templates).
