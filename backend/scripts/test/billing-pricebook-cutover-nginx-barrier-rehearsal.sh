#!/usr/bin/env bash
# Real-nginx rehearsal of the CUTOVER-503 external barrier against a layout derived from the live
# Hostinger site (fixtures/nginx-sites-enabled-synqdrive.production-2026-12-20.conf).
# Disposable: temp dirs + loopback ports only. No production access.
#
# Requires: nginx, python3, curl. Set BILLING_CUTOVER_REQUIRE_NGINX=1 (CI) to fail instead of skip when nginx is absent.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OPS="${ROOT}/scripts/ops"
FIXTURE="${OPS}/fixtures/nginx-sites-enabled-synqdrive.production-2026-12-20.conf"

fail() { echo "NGINX_BARRIER_REHEARSAL_FAIL: $*" >&2; exit 1; }
pass() { echo "NGINX_BARRIER_REHEARSAL_PASS: $*"; }

if ! command -v nginx >/dev/null 2>&1; then
  if [[ "${BILLING_CUTOVER_REQUIRE_NGINX:-0}" == "1" ]]; then fail "nginx binary required but missing"; fi
  echo "NGINX_BARRIER_REHEARSAL_SKIP: nginx not installed (set BILLING_CUTOVER_REQUIRE_NGINX=1 to require)"
  exit 0
fi
command -v python3 >/dev/null 2>&1 || fail "python3 required"
command -v curl >/dev/null 2>&1 || fail "curl required"

T="$(mktemp -d)"
PORT_FRONT=18080; PORT_REDIR=18079; PORT_A=18091; PORT_B=18092
cleanup() {
  [[ -f "${T}/nginx.pid" ]] && kill "$(cat "${T}/nginx.pid")" 2>/dev/null || true
  [[ -f "${T}/up.pids" ]] && xargs -r kill <"${T}/up.pids" 2>/dev/null || true
  rm -rf "$T"
}
trap cleanup EXIT

CONF="${T}/nginx"
mkdir -p "${CONF}/conf.d" "${CONF}/sites-enabled" "${T}/shared" "${T}/tmp"
SITE="${CONF}/sites-enabled/synqdrive"

# --- stub upstreams (counts mutations that reach the application) ---
cat >"${T}/upstream.py" <<'PY'
import sys, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
port = int(sys.argv[1]); log = sys.argv[2]
class H(BaseHTTPRequestHandler):
    def _r(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n: self.rfile.read(n)
        m = self.command; p = self.path.split('?')[0]
        if m in ('POST','PUT','PATCH','DELETE') and p.lower().startswith('/api/v1/admin/billing'):
            open(log, 'a').write(f"{m} {p}\n"); code = 202
        elif m == 'GET' and p == '/api/v1/health': code = 200
        elif m == 'GET': code = 401
        elif m == 'OPTIONS': code = 204
        else: code = 404
        b = json.dumps({"upstream": port}).encode()
        self.send_response(code); self.send_header('Content-Type','application/json')
        self.send_header('Content-Length', str(len(b))); self.end_headers()
        if m != 'HEAD': self.wfile.write(b)
    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = do_HEAD = _r
    def log_message(self, *a): pass
ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
PY
: >"${T}/upstream-mutations.log"
for p in "$PORT_A" "$PORT_B"; do
  python3 "${T}/upstream.py" "$p" "${T}/upstream-mutations.log" & echo $! >>"${T}/up.pids"
done

# --- site derived from live fixture: only TLS/listen/upstream ports differ ---
sed -E \
  -e '/listen \[::\]:443 ssl ipv6only=on;/d' \
  -e "s#listen 443 ssl;#listen 127.0.0.1:${PORT_FRONT};#" \
  -e '/ssl_certificate/d' -e '/ssl_dhparam/d' -e '/letsencrypt/d' \
  -e "s#listen 80 default_server;#listen 127.0.0.1:${PORT_REDIR} default_server;#" \
  -e '/listen \[::\]:80 default_server;/d' \
  -e "s#127.0.0.1:3001#127.0.0.1:${PORT_A}#" -e "s#127.0.0.1:3002#127.0.0.1:${PORT_B}#" \
  "$FIXTURE" >"$SITE"

cat >"${CONF}/nginx.conf" <<EOF
pid ${T}/nginx.pid;
error_log ${T}/error.log;
events { worker_connections 64; }
http {
  access_log ${T}/access.log;
  client_body_temp_path ${T}/tmp/body; proxy_temp_path ${T}/tmp/proxy; fastcgi_temp_path ${T}/tmp/fcgi;
  uwsgi_temp_path ${T}/tmp/uwsgi; scgi_temp_path ${T}/tmp/scgi;
  include ${CONF}/conf.d/*.conf;
  include ${CONF}/sites-enabled/*;
}
EOF

NGINX_T="nginx -t -c ${CONF}/nginx.conf -p ${T}/"
NGINX_RELOAD="nginx -s reload -c ${CONF}/nginx.conf -p ${T}/"
$NGINX_T >/dev/null 2>&1 || { $NGINX_T; fail "baseline rehearsal config invalid"; }
nginx -c "${CONF}/nginx.conf" -p "${T}/" || fail "nginx start"
sleep 0.5

export SYNQDRIVE_BARRIER_TEST_HARNESS=1 NGINX_CONF_ROOT="$CONF" SYNQDRIVE_NGINX_SITE="$SITE" \
  SYNQDRIVE_SHARED_ROOT="${T}/shared" BARRIER_NGINX_TEST_CMD="$NGINX_T" BARRIER_NGINX_RELOAD_CMD="$NGINX_RELOAD" \
  BILLING_CUTOVER_BARRIER_BASE_URL="http://127.0.0.1:${PORT_FRONT}" BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS=120

c() { curl -sS -o /dev/null -w '%{http_code}' --max-time 5 "$@"; }
# After disable, old nginx workers may still return 503 until graceful reload finishes (same class as verify off).
wait_covered_put_upstream() {
  local attempt=0 ok=0 need="${BILLING_CUTOVER_BARRIER_VERIFY_CONSECUTIVE:-6}" max="${BILLING_CUTOVER_BARRIER_VERIFY_RETRIES:-60}" code=000
  while :; do
    code="$(c -X PUT -d '{}' "$COVERED")"
    attempt=$((attempt + 1))
    if [[ "$code" == "202" ]]; then ok=$((ok + 1)); else ok=0; fi
    [[ "$ok" -ge "$need" || "$attempt" -ge "$max" ]] && break
    sleep 0.25
  done
  if [[ "$ok" -lt "$need" ]]; then
    fail "mutation reaches upstream after disable (want consecutive ${need}x HTTP 202; last_http_code=${code})"
  fi
}
U="http://127.0.0.1:${PORT_FRONT}"
COVERED="${U}/api/v1/admin/billing/pricebooks/abc/versions"

# 1) baseline: mutation reaches upstream, GET health 200
[[ "$(c -X PUT -d '{}' "$COVERED")" == "202" ]] || fail "baseline covered PUT should reach upstream (202)"
[[ "$(c "${U}/api/v1/health")" == "200" ]] || fail "baseline health 200"
BASE_MUT="$(wc -l <"${T}/upstream-mutations.log")"
pass "baseline_proxy_ok"

# 2) render against the UNMODIFIED production fixture: include exactly once, in the proxy (443) block only
# shellcheck source=../ops/lib/billing-pricebook-cutover-nginx-barrier.lib.sh
source "${OPS}/lib/billing-pricebook-cutover-nginx-barrier.lib.sh"
RENDERED="$(barrier_render_site_with_include "$FIXTURE" /etc/nginx/synqdrive-billing-cutover/server-barrier.conf)"
[[ "$(grep -c 'BEGIN SYNQDRIVE_BILLING_CUTOVER_BARRIER' <<<"$RENDERED")" == "1" ]] || fail "include must be inserted exactly once into production layout"
awk '/^server \{/{n++} /BEGIN SYNQDRIVE_BILLING_CUTOVER_BARRIER/{print n}' <<<"$RENDERED" | grep -qx 1 || fail "include must land in first server block (443 proxy)"
diff <(barrier_render_site_without_include <(printf '%s\n' "$RENDERED") ) "$FIXTURE" >/dev/null || fail "render+strip must round-trip production fixture"
pass "production_layout_render_roundtrip"

SITE_SHA="$(sha256sum "$SITE" | awk '{print $1}')"

# 3) enable (via script) -> mutation 503 / GET 200 / nothing reaches upstream
bash "${OPS}/billing-pricebook-cutover-external-barrier-enable.sh" || fail "enable script"
[[ "$(c -X PUT -d '{}' "$COVERED")" == "503" ]] || fail "covered PUT must be 503"
[[ "$(c -X POST -d '{}' "${U}/API/V1/admin/billing/PriceBooks")" == "503" ]] || fail "case-insensitive path must be 503"
[[ "$(c -X POST -d '{}' "${U}/api/v1/admin/billing/stripe-catalog-sync/x")" == "503" ]] || fail "stripe-catalog path 503"
[[ "$(c "${U}/api/v1/health")" == "200" ]] || fail "GET health must stay 200"
[[ "$(c "$COVERED")" == "401" ]] || fail "covered GET must proxy (401 from stub)"
[[ "$(c -X OPTIONS "$COVERED")" == "204" ]] || fail "OPTIONS must proxy"
[[ "$(c -X POST -d '{}' "${U}/api/v1/auth/login")" == "404" ]] || fail "uncovered mutation must proxy"
[[ "$(c -X POST -d '{}' "http://127.0.0.1:${PORT_REDIR}/api/v1/admin/billing/pricebooks")" == "301" ]] || fail "port-80 redirect server unaffected"
# Only the verifier's own fixed zero-UUID probe may race through old workers during the graceful reload.
[[ "$(tail -n +$((BASE_MUT + 1)) "${T}/upstream-mutations.log" | grep -vc '00000000-0000-0000-0000-000000000099' || true)" == "0" ]] || fail "no real covered mutation may reach upstream while barrier is on"
MARK="$(wc -l <"${T}/upstream-mutations.log")"
c -X PUT -d '{}' "$COVERED" >/dev/null
[[ "$(wc -l <"${T}/upstream-mutations.log")" == "$MARK" ]] || fail "mutation reached upstream with barrier fully on"
curl -sSI -X PUT --max-time 5 "$COVERED" | tr -d '\r' | grep -qi '^retry-after: 120$' || fail "Retry-After 120 header"
bash "${OPS}/billing-pricebook-cutover-external-barrier-verify.sh" on || fail "verify on"
[[ -f "${T}/shared/state/billing-pricebook-cutover/external-503-barrier.enabled" ]] || fail "marker present"
pass "barrier_on_mutations_503_get_200"

# 4) double enable refused
if bash "${OPS}/billing-pricebook-cutover-external-barrier-enable.sh" >/dev/null 2>&1; then fail "second enable must be refused"; fi
pass "double_enable_refused"

# 5) disable -> exact restore, mutations flow again
bash "${OPS}/billing-pricebook-cutover-external-barrier-disable.sh" || fail "disable script"
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site must be byte-identical after disable"
[[ ! -e "${CONF}/conf.d/00-synqdrive-billing-cutover-barrier-map.conf" && ! -e "${CONF}/synqdrive-billing-cutover" ]] || fail "barrier files removed"
[[ ! -f "${T}/shared/state/billing-pricebook-cutover/external-503-barrier.enabled" ]] || fail "marker removed"
bash "${OPS}/billing-pricebook-cutover-external-barrier-verify.sh" off || fail "verify off"
wait_covered_put_upstream
pass "barrier_off_exact_restore"

# 6) fault injection: nginx -t fails after install -> automatic rollback to byte-identical site, no stray files
CNT="${T}/tcount"; echo 0 >"$CNT"
export BARRIER_NGINX_TEST_CMD="n=\$(cat ${CNT}); echo \$((n+1)) >${CNT}; if [ \$n -ge 1 ]; then exit 1; fi; ${NGINX_T}"
if bash "${OPS}/billing-pricebook-cutover-external-barrier-enable.sh" >/dev/null 2>&1; then fail "enable must fail when nginx -t fails"; fi
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site must be restored after failed enable"
[[ ! -e "${CONF}/conf.d/00-synqdrive-billing-cutover-barrier-map.conf" ]] || fail "map removed after failed enable"
export BARRIER_NGINX_TEST_CMD="$NGINX_T"
$NGINX_T >/dev/null 2>&1 || fail "nginx config still valid after rollback"
pass "failed_enable_rolls_back"

# 7) disable when not enabled is a safe no-op
bash "${OPS}/billing-pricebook-cutover-external-barrier-disable.sh" >/dev/null || fail "idempotent disable"
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site untouched by idempotent disable"
pass "disable_idempotent"

echo "ALL_BILLING_CUTOVER_NGINX_BARRIER_REHEARSAL_PASS nginx=$(nginx -v 2>&1 | cut -d/ -f2)"
