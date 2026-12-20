#!/usr/bin/env bash
# Read-only production preflight for billing / pricebook controlled cutover rehearsal.
# Does not mutate production env, processes, or schema.
#
# Modes:
#   default     — requires external health PASS (routine deploy rehearsal)
#   maintenance — SYNQDRIVE_BILLING_PRICEBOOK_MAINTENANCE_PREFLIGHT=1 allows health FAIL (replicas stopped)
set -euo pipefail

BACKEND_ENV="${BACKEND_ENV:-/opt/synqdrive/shared/backend.env}"
CURRENT="${SYNQDRIVE_CURRENT_LINK:-/opt/synqdrive/current}"
HEALTH_URL="${SYNQDRIVE_EXTERNAL_HEALTH_URL:-https://app.synqdrive.eu/api/v1/health}"
MAINTENANCE_MODE="${SYNQDRIVE_BILLING_PRICEBOOK_MAINTENANCE_PREFLIGHT:-0}"

if [[ ! -f "$BACKEND_ENV" ]]; then
  echo "BILLING_PRICEBOOK_PREFLIGHT=FAIL"
  echo "ERROR: backend.env missing" >&2
  exit 1
fi

echo "PREFLIGHT_MODE=$([[ "$MAINTENANCE_MODE" == "1" ]] && echo maintenance || echo normal)"
echo "DEPLOYED_BACKEND_SHA=$(git -C "$CURRENT" rev-parse HEAD 2>/dev/null || echo UNKNOWN)"
echo "REPLICA_A_PM2=${SYNQDRIVE_REPLICA_A_PM2_NAME:-synqdrive}"
echo "REPLICA_B_PM2=${SYNQDRIVE_REPLICA_B_PM2_NAME:-synqdrive-b}"

# Replicas live under the ROOT PM2 daemon (/root/.pm2); the operator's own PM2 home is empty (wrong-principal trap).
# Read-only: never spawn a daemon — require a live pm2.pid before jlist.
PM2_ROOT_HOME="${SYNQDRIVE_BILLING_CUTOVER_PM2_HOME:-/root/.pm2}"
pm2_root() { if [[ "$(id -u)" == "0" ]]; then env PM2_HOME="$PM2_ROOT_HOME" "$@"; else sudo -n -H env PM2_HOME="$PM2_ROOT_HOME" "$@"; fi; }
if command -v pm2 >/dev/null 2>&1 && pm2_root sh -c 'test -s "$PM2_HOME/pm2.pid" && kill -0 "$(cat "$PM2_HOME/pm2.pid")"' 2>/dev/null; then
  echo "PM2_PRINCIPAL=root PM2_HOME=${PM2_ROOT_HOME}"
  pm2_root pm2 jlist 2>/dev/null | node -e '
    let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{
      try{
        const apps=JSON.parse(d).filter(a=>["synqdrive","synqdrive-b"].includes(a.name));
        for(const a of apps){
          console.log(`PM2_${a.name}_status=${a.pm2_env?.status||"unknown"}`);
          console.log(`PM2_${a.name}_restarts=${a.pm2_env?.restart_time||0}`);
        }
      }catch(e){console.log("PM2_PARSE=FAIL")}
    })'
else
  echo "PM2_PRINCIPAL=unavailable (root PM2 daemon not reachable via sudo -n -H; treat as HOLD for cutover decisions)"
fi

grep -E '^(BILLING_PRICEBOOK_MUTATIONS_DRAINING=|BILLING_PRICEBOOK_MUTATIONS_DRAINING_RETRY_AFTER_SECONDS=|SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=|BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED=|BILLING_PRICEBOOK_SAFE_DELETE_ATTESTATION_SKIP=|BILLING_EMAIL_ENABLED=|REDIS_URL=|\# REDIS)' "$BACKEND_ENV" 2>/dev/null | sed -E 's/^(REDIS_URL=).*/\1[REDACTED]/' || true

MARKER="${SYNQDRIVE_SHARED_ROOT:-/opt/synqdrive/shared}/state/billing-pricebook-cutover/external-503-barrier.enabled"
if [[ -f "$MARKER" ]]; then
  echo "EXTERNAL_BARRIER_MARKER=ENABLED mtime=$(stat -c %y "$MARKER" 2>/dev/null || echo unknown)"
else
  echo "EXTERNAL_BARRIER_MARKER=absent"
fi

if curl -sf "$HEALTH_URL" >/dev/null 2>&1; then
  echo "EXTERNAL_HEALTH=PASS"
  curl -sf "$HEALTH_URL" 2>/dev/null | node -e '
    let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{
      try{
        const j=JSON.parse(d);
        const w=j.workersEnabled ?? j.health?.workersEnabled;
        if(w!=null) console.log(`HEALTH_workersEnabled=${w}`);
      }catch(_){}
    })' || true
else
  if [[ "$MAINTENANCE_MODE" == "1" ]]; then
    echo "EXTERNAL_HEALTH=EXPECTED_FAIL_MAINTENANCE_MODE"
  else
    echo "EXTERNAL_HEALTH=FAIL"
    exit 1
  fi
fi

MIGRATE_RC=0
MIGRATE_OUT="$(
  sudo bash -lc "set -a; source ${BACKEND_ENV}; set +a; cd ${CURRENT}/backend && ./node_modules/.bin/prisma migrate status 2>&1" || MIGRATE_RC=$?
)"
if [[ "$MIGRATE_RC" -ne 0 ]]; then
  echo "PRISMA_MIGRATE_STATUS=FAIL"
  printf '%s\n' "$MIGRATE_OUT" >&2
  exit 1
fi
echo "PRISMA_MIGRATE_STATUS=OK"
printf '%s\n' "$MIGRATE_OUT" | tail -8

echo "BILLING_PRICEBOOK_PREFLIGHT=PASS"