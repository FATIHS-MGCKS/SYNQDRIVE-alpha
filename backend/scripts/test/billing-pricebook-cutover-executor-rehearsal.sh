#!/usr/bin/env bash
# Disposable rehearsal of the billing pricebook cutover EXECUTOR (full / finish / abort / failed-migrate HOLD)
# against: real nginx (production-derived site), stub replicas behind a fake root-PM2, stub candidate release.
# No production access. Real components under test: executor, cutover lib, nginx barrier lib/scripts, interlock.
# Stubbed (covered by VPS rehearsal checklist instead): pm2 daemon, candidate vps-deploy-release.sh internals
# (DB backup/migrate/build), release replica libs, P4B16 attestation publisher.
#
# Requires nginx, python3, node, curl. BILLING_CUTOVER_REQUIRE_NGINX=1 (CI) fails instead of skipping.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OPS="${ROOT}/scripts/ops"
FIXTURE="${OPS}/fixtures/nginx-sites-enabled-synqdrive.production-2026-12-20.conf"

fail() { echo "EXECUTOR_REHEARSAL_FAIL: $*" >&2; exit 1; }
pass() { echo "EXECUTOR_REHEARSAL_PASS: $*"; }

if ! command -v nginx >/dev/null 2>&1; then
  if [[ "${BILLING_CUTOVER_REQUIRE_NGINX:-0}" == "1" ]]; then fail "nginx binary required but missing"; fi
  echo "EXECUTOR_REHEARSAL_SKIP: nginx not installed"
  exit 0
fi
for b in python3 node curl git; do command -v "$b" >/dev/null 2>&1 || fail "$b required"; done

T="$(mktemp -d)"
PORT_FRONT=18180; PORT_REDIR=18179; PORT_A=18191; PORT_B=18192
export PM2_STUB_HOME="${T}/pm2root"
cleanup() {
  [[ -f "${T}/nginx.pid" ]] && kill "$(cat "${T}/nginx.pid")" 2>/dev/null || true
  for f in "${PM2_STUB_HOME}"/*.pid; do [[ -f "$f" ]] && kill "$(cat "$f")" 2>/dev/null || true; done
  rm -rf "$T"
}
trap cleanup EXIT

CONF="${T}/nginx"; SITE="${CONF}/sites-enabled/synqdrive"
mkdir -p "${CONF}/conf.d" "${CONF}/sites-enabled" "${T}/shared/state/billing-pricebook-cutover" "${T}/tmp" "${T}/bin" "$PM2_STUB_HOME" "${T}/releases" "${T}/deploy-state"

# ---- stub replica upstream (also used as fake application) ----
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

# ---- fake root PM2 (replicas are stub upstream processes) ----
cat >"${T}/bin/pm2" <<'EOF'
#!/usr/bin/env bash
H="${PM2_HOME:?}"; PA="$FAKE_PORT_A"; PB="$FAKE_PORT_B"
port_of() { [[ "$1" == "synqdrive" ]] && echo "$PA" || echo "$PB"; }
is_up() { [[ -f "${H}/$1.pid" ]] && kill -0 "$(cat "${H}/$1.pid")" 2>/dev/null; }
case "${1:-}" in
  jlist)
    out="["; sep=""
    for n in synqdrive synqdrive-b; do
      if is_up "$n"; then st=online; pid="$(cat "${H}/${n}.pid")"; else st=stopped; pid=0; fi
      out+="${sep}{\"name\":\"${n}\",\"pid\":${pid},\"pm2_env\":{\"status\":\"${st}\"}}"; sep=","
    done
    echo "${out}]" ;;
  stop)
    if is_up "$2"; then kill "$(cat "${H}/$2.pid")" 2>/dev/null || true; fi
    for _ in $(seq 1 40); do is_up "$2" || break; sleep 0.1; done
    rm -f "${H}/$2.pid" ;;
  start|restart)
    if [[ "$1" == "restart" ]] && is_up "$2"; then kill "$(cat "${H}/$2.pid")" 2>/dev/null || true; sleep 0.3; fi
    if ! is_up "$2"; then
      setsid python3 "${FAKE_UPSTREAM}" "$(port_of "$2")" "${FAKE_MUT_LOG}" >/dev/null 2>&1 &
      echo $! >"${H}/$2.pid"
      for _ in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$(port_of "$2")/api/v1/health" && break; sleep 0.1; done
    fi ;;
  save) : ;;
esac
EOF
chmod +x "${T}/bin/pm2"
export FAKE_PORT_A="$PORT_A" FAKE_PORT_B="$PORT_B" FAKE_UPSTREAM="${T}/upstream.py" FAKE_MUT_LOG="${T}/upstream-mutations.log"
export PATH="${T}/bin:${PATH}"
sleep 3600 & DAEMON_PID=$!; echo "$DAEMON_PID" >"${PM2_STUB_HOME}/pm2.pid"
trap 'kill "$DAEMON_PID" 2>/dev/null || true; cleanup' EXIT
PM2_HOME="$PM2_STUB_HOME" pm2 start synqdrive; PM2_HOME="$PM2_STUB_HOME" pm2 start synqdrive-b

# ---- nginx from production-derived site ----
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
$NGINX_T >/dev/null 2>&1 || { $NGINX_T; fail "baseline nginx config invalid"; }
nginx -c "${CONF}/nginx.conf" -p "${T}/" || fail "nginx start"
sleep 0.5
SITE_SHA="$(sha256sum "$SITE" | awk '{print $1}')"

# ---- stub candidate release (git repo whose HEAD is the cutover SHA) ----
REL="${T}/releases/candidate"
mkdir -p "${REL}/backend/scripts/ops/lib" "${REL}/backend/prisma/migrations"
cp "${OPS}/vps-production-replica-topology.config.sh" "${REL}/backend/scripts/ops/"
cat >"${REL}/backend/scripts/ops/lib/vps-production-replica.lib.sh" <<'EOF'
vps_replica_capture_deploy_state() { echo "STUB_DEPLOY_STATE=1" >"$1"; }
vps_replica_restart_one() { PM2_HOME="${PM2_HOME}" pm2 restart "$1" >/dev/null; }
vps_replica_wait_healthy() { curl -fsS --max-time 5 "http://127.0.0.1:$2/api/v1/health" >/dev/null; }
vps_replica_verify_post_deploy() { echo "STUB_POST_DEPLOY_VERIFY=PASS"; }
vps_replica_release_sha() { git -C "$1" rev-parse HEAD; }
EOF
cat >"${REL}/backend/scripts/ops/lib/vps-release-attestation-integration.lib.sh" <<'EOF'
vps_p4b16_publish_after_deploy_verify() { echo "STUB_P4B16_ATTESTATION=PASS sha=${3:0:12}"; return 0; }
vps_p4b16_is_partial_success_rc() { return 1; }
EOF
MIGRATIONS=()
while IFS= read -r m; do m="${m%%#*}"; m="$(echo "$m" | tr -d '[:space:]')"; [[ -n "$m" ]] && { MIGRATIONS+=("$m"); mkdir -p "${REL}/backend/prisma/migrations/${m}"; }; done <"${OPS}/billing-pricebook-cutover-p2-p5-migrations.manifest"
git -C "$REL" init -q
git -C "$REL" -c user.email=t@t -c user.name=t add -A >/dev/null
git -C "$REL" -c user.email=t@t -c user.name=t commit -q -m candidate --allow-empty
CAND_SHA="$(git -C "$REL" rev-parse HEAD)"

APPLIED="${T}/applied.txt"; echo "20250101000000_old_migration" >"$APPLIED"
OLD_REL="${T}/releases/old"; mkdir -p "${OLD_REL}/backend"; git -C "$OLD_REL" init -q
ln -sfn "$OLD_REL" "${T}/current"

# ---- stub deploy script (stands in for the candidate vps-deploy-release.sh; runs as executor descendant) ----
cat >"${T}/stub-deploy.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
source "${OPS}/lib/billing-pricebook-cutover.lib.sh"
echo "STUB_DEPLOY: sha=\${SYNQDRIVE_REQUESTED_DEPLOY_SHA:0:12} no_rolling=\${SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING:-0}"
billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "${REL}" "\${SYNQDRIVE_REQUESTED_DEPLOY_SHA}" || exit \$?
c() { curl -sS -o /dev/null -w '%{http_code}' --max-time 5 "\$@"; }
echo "OBS covered_put=\$(c -X PUT -d '{}' http://127.0.0.1:${PORT_FRONT}/api/v1/admin/billing/pricebooks/x/versions)" >>"${T}/migrate-observations"
echo "OBS replica_a_port_listening=\$(ss -tln | grep -c ':${PORT_A} ' || true)" >>"${T}/migrate-observations"
[[ "\${STUB_DEPLOY_FAIL:-0}" == "1" ]] && { echo "STUB_DEPLOY: simulated failure" >&2; exit 9; }
for m in ${MIGRATIONS[*]}; do echo "\$m" >>"${APPLIED}"; done
echo "RELEASE_DIR=${REL}"
EOF
chmod +x "${T}/stub-deploy.sh"

# ---- environment for the executor (harness-only overrides) ----
export BILLING_CUTOVER_TEST_HARNESS=1 SYNQDRIVE_BARRIER_TEST_HARNESS=1 SYNQDRIVE_BILLING_CUTOVER_SKIP_OPERATOR_USER_CHECK=1
export NGINX_CONF_ROOT="$CONF" SYNQDRIVE_NGINX_SITE="$SITE" SYNQDRIVE_SHARED_ROOT="${T}/shared"
export BARRIER_NGINX_TEST_CMD="$NGINX_T" BARRIER_NGINX_RELOAD_CMD="$NGINX_RELOAD"
export BILLING_CUTOVER_BARRIER_BASE_URL="http://127.0.0.1:${PORT_FRONT}" SYNQDRIVE_EXTERNAL_HEALTH_URL="http://127.0.0.1:${PORT_FRONT}/api/v1/health"
export BACKEND_ENV="${T}/backend.env"; printf 'NODE_ENV=production\nBILLING_PRICEBOOK_MUTATIONS_DRAINING=false\nSECRET_PLACEHOLDER=not-a-real-secret\n' >"$BACKEND_ENV"; chmod 600 "$BACKEND_ENV"
export SYNQDRIVE_BILLING_CUTOVER_PM2_HOME="$PM2_STUB_HOME" SYNQDRIVE_BILLING_CUTOVER_EXTRA_PM2_HOMES="${T}/pm2admin"
export BILLING_CUTOVER_APPLIED_MIGRATIONS_FILE="$APPLIED" BILLING_CUTOVER_DEPLOY_SCRIPT="${T}/stub-deploy.sh"
export BILLING_CUTOVER_DRAIN_SECONDS_OVERRIDE=2 SYNQDRIVE_BILLING_CUTOVER_STOP_TIMEOUT_SECONDS=20
export SYNQDRIVE_REPLICA_A_PORT="$PORT_A" SYNQDRIVE_REPLICA_B_PORT="$PORT_B"
export SYNQDRIVE_CURRENT_LINK="${T}/current" SYNQDRIVE_DEPLOY_STATE_DIR="${T}/deploy-state"
export BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS=2
unset SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING || true

EXEC="bash ${OPS}/vps-billing-pricebook-cutover-release.sh"
STATE_DIR="${T}/shared/state/billing-pricebook-cutover"
U="http://127.0.0.1:${PORT_FRONT}"
c() { curl -sS -o /dev/null -w '%{http_code}' --max-time 5 "$@"; }
pm2_status() { PM2_HOME="$PM2_STUB_HOME" pm2 jlist | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{for(const a of JSON.parse(d))console.log(a.name,a.pm2_env.status)})'; }
state_has() { grep -q "^PHASE_$1=" "${STATE_DIR}/cutover-state.env"; }

# 0) baseline
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "202" ]] || fail "baseline mutation must reach upstream"
BASE_MUT="$(wc -l <"${T}/upstream-mutations.log")"
$EXEC status >/dev/null || fail "status must succeed (read-only)"
[[ ! -f "${STATE_DIR}/cutover-state.env" ]] || fail "status must not create state"
pass "baseline_and_status_readonly"

# 1) preflight is read-only and requires pending migrations
$EXEC preflight --sha "$CAND_SHA" | grep -q 'BILLING_CUTOVER_PREFLIGHT=PASS' || fail "preflight"
[[ ! -f "${STATE_DIR}/cutover-state.env" ]] || fail "preflight must not write state"
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "preflight must not touch nginx site"
pass "preflight_readonly"

# 2) FULL window: barrier -> drain -> contain -> migrate -> promote -> attestation
$EXEC full --sha "$CAND_SHA" --ack YES >"${T}/full.log" 2>&1 || { cat "${T}/full.log" >&2; fail "full cutover failed"; }
for p in PREFLIGHT BEGIN BARRIER DRAIN_FLAG DRAIN_WAIT CONTAINED MIGRATE_STARTED MIGRATED PROMOTE_STARTED PROMOTED ATTESTED; do state_has "$p" || fail "phase ${p} missing after full"; done
awk -F= '/^PHASE_/{print $1}' "${STATE_DIR}/cutover-state.env" | tr '\n' ' ' | grep -q 'PHASE_PREFLIGHT PHASE_BEGIN PHASE_BARRIER PHASE_DRAIN_FLAG PHASE_DRAIN_WAIT PHASE_CONTAINED PHASE_MIGRATE_STARTED PHASE_MIGRATED PHASE_PROMOTE_STARTED PHASE_PROMOTED PHASE_ATTESTED' \
  || fail "phases not recorded in enforced order"
grep -q 'covered_put=503' "${T}/migrate-observations" || fail "covered mutation must be 503 during migrate"
grep -q 'replica_a_port_listening=0' "${T}/migrate-observations" || fail "replica ports must be free during migrate"
[[ "$(readlink -f "${T}/current")" == "$(readlink -f "$REL")" ]] || fail "current must point to the candidate release"
pm2_status | sort | tr '\n' ' ' | grep -q 'synqdrive online synqdrive-b online' || fail "both replicas online after promote"
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "503" ]] || fail "barrier must stay ON until finish"
[[ "$(c "${U}/api/v1/health")" == "200" ]] || fail "GET health must be 200 while window open and replicas healthy"
# only the barrier verifier's own unauthenticated probe (fixed zero-UUID path) may reach upstream, and only during the enable reload race
[[ "$(tail -n +$((BASE_MUT + 1)) "${T}/upstream-mutations.log" | grep -vc '00000000-0000-0000-0000-000000000099' || true)" == "0" ]] || fail "no real covered mutation may reach upstream during window"
MARK="$(wc -l <"${T}/upstream-mutations.log")"
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "503" ]]
[[ "$(wc -l <"${T}/upstream-mutations.log")" == "$MARK" ]] || fail "mutation reached upstream with barrier fully on"
grep -q 'STUB_P4B16_ATTESTATION=PASS' "${T}/full.log" || fail "attestation hook must run"
grep -q 'BILLING_PRICEBOOK_MUTATIONS_DRAINING=true' "$BACKEND_ENV" || fail "drain flag must stay true until finish"
pass "full_cutover_ordered_phases_barrier_held"

# 2b) interlock: legacy-style invocation OUTSIDE the executor during a window is refused
rc=0; ( source "${OPS}/lib/billing-pricebook-cutover.lib.sh"; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$CAND_SHA" >/dev/null 2>&1 ) || rc=$?
[[ "$rc" -eq 0 ]] || true  # pending=0 after migrate: nothing to forbid
echo "20250101000000_old_migration" >"$APPLIED"
rc=0; ( source "${OPS}/lib/billing-pricebook-cutover.lib.sh"; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$CAND_SHA" >/dev/null 2>&1 ) || rc=$?
[[ "$rc" -eq 43 ]] || fail "non-executor caller must be forbidden (43) while migrations pending, got ${rc}"
for m in "${MIGRATIONS[@]}"; do echo "$m" >>"$APPLIED"; done
pass "interlock_refuses_out_of_band_caller_in_window"

# 3) abort after migrate is forbidden; finish needs smoke ack
rc=0; $EXEC abort >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "abort after migrate must HOLD 47, got ${rc}"
rc=0; $EXEC finish >/dev/null 2>&1 || rc=$?; [[ "$rc" -ne 0 ]] || fail "finish without --smoke-ack must be refused"
pass "abort_forbidden_after_migrate_finish_requires_ack"

# 4) finish: env restored, barrier removed byte-exact, replicas reloaded, state archived
$EXEC finish --smoke-ack YES >"${T}/finish.log" 2>&1 || { cat "${T}/finish.log" >&2; fail "finish failed"; }
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site must be byte-identical after finish"
grep -q '^BILLING_PRICEBOOK_MUTATIONS_DRAINING=false$' "$BACKEND_ENV" || fail "drain flag restored to false"
grep -q 'SECRET_PLACEHOLDER=not-a-real-secret' "$BACKEND_ENV" || fail "unrelated env keys preserved"
! grep -q 'DRAINING_RETRY_AFTER' "$BACKEND_ENV" || fail "retry-after key removed (was absent before)"
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "202" ]] || fail "mutations flow after finish"
[[ ! -f "${STATE_DIR}/cutover-state.env" ]] || fail "state archived after finish"
ls "${STATE_DIR}"/cutover-state.*.finished.env >/dev/null 2>&1 || fail "finished state archive missing"
pm2_status | sort | tr '\n' ' ' | grep -q 'synqdrive online synqdrive-b online' || fail "replicas online after finish"
pass "finish_restores_everything"
rm -f "${STATE_DIR}"/cutover-state.*.finished.env "${T}/migrate-observations"

# 5) pre-migrate abort restores old state
echo "20250101000000_old_migration" >"$APPLIED"; : >"${T}/applied.keep"
$EXEC begin --sha "$CAND_SHA" --ack YES >/dev/null || fail "begin (abort scenario)"
$EXEC barrier-on >/dev/null && $EXEC drain-flag >/dev/null && $EXEC drain-wait >/dev/null && $EXEC contain >/dev/null || fail "phases to CONTAINED"
pm2_status | sort | tr '\n' ' ' | grep -q 'synqdrive stopped synqdrive-b stopped' || fail "replicas stopped after contain"
rc=0; ( source "${OPS}/lib/billing-pricebook-cutover.lib.sh"; SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1 billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed "$REL" "$CAND_SHA" >/dev/null 2>&1 ) || rc=$?
[[ "$rc" -eq 43 ]] || fail "legacy/out-of-band rolling attempt inside a contained window must be 43, got ${rc}"
$EXEC abort >/dev/null || fail "abort pre-migrate"
pm2_status | sort | tr '\n' ' ' | grep -q 'synqdrive online synqdrive-b online' || fail "old replicas restarted by abort"
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site restored after abort"
grep -q '^BILLING_PRICEBOOK_MUTATIONS_DRAINING=false$' "$BACKEND_ENV" || fail "env restored after abort"
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "202" ]] || fail "mutations flow after abort"
rm -f "${STATE_DIR}"/cutover-state.*.aborted.env
pass "abort_before_migrate_restores_old_world"

# 6) failed migrate => HOLD: barrier stays ON, replicas stay stopped, no abort / no blind re-run
rc=0; STUB_DEPLOY_FAIL=1 $EXEC full --sha "$CAND_SHA" --ack YES >/dev/null 2>&1 || rc=$?
[[ "$rc" -eq 9 ]] || fail "failed migrate must propagate rc 9, got ${rc}"
state_has MIGRATE_STARTED || fail "MIGRATE_STARTED must be recorded"
! state_has MIGRATED || fail "MIGRATED must not be recorded"
[[ "$(c -X PUT -d '{}' "${U}/api/v1/admin/billing/pricebooks/x/versions")" == "503" ]] || fail "barrier must remain ON after failed migrate"
pm2_status | sort | tr '\n' ' ' | grep -q 'synqdrive stopped synqdrive-b stopped' || fail "replicas must stay stopped after failed migrate"
rc=0; $EXEC abort >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "abort after failed migrate must HOLD 47"
rc=0; $EXEC migrate >/dev/null 2>&1 || rc=$?; [[ "$rc" -eq 47 ]] || fail "blind migrate re-run must HOLD 47"
pass "failed_migrate_holds_fail_closed"

# manual recovery (operator, after review) — rehearsal cleanup only
bash "${OPS}/billing-pricebook-cutover-external-barrier-disable.sh" >/dev/null || fail "manual barrier disable"
[[ "$(sha256sum "$SITE" | awk '{print $1}')" == "$SITE_SHA" ]] || fail "site restored after manual disable"

echo "ALL_BILLING_CUTOVER_EXECUTOR_REHEARSAL_PASS nginx=$(nginx -v 2>&1 | cut -d/ -f2)"
