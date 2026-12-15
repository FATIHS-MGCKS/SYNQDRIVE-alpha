#!/usr/bin/env bash
# MCE P3 — idempotent mechanical conflict recovery (ledger / locks / guard).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
LEDGER_REL="architecture/platform-reorientation/PROGRESS_LEDGER.md"
MODE="all"
DRY_RUN=0
WRITE_LEDGER=0
FORCE_LEGACY=0

usage() {
  echo "usage: mechanical-conflict-recover.sh --mode ledger|locks|guard|all [--dry-run] [--write-ledger] [--force-legacy]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) MODE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    --write-ledger) WRITE_LEDGER=1; shift ;;
    --force-legacy) FORCE_LEGACY=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown arg: $1" >&2; usage; exit 1 ;;
  esac
done

log() { echo "[mce-recover] $*"; }
run() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "dry-run: $*"
  else
    "$@"
  fi
}

recover_ledger() {
  log "ledger: fetch origin/main"
  run git -C "$ROOT" fetch origin main
  local mb main_ledger cur_ledger
  mb="$(git -C "$ROOT" merge-base HEAD origin/main)"
  main_ledger="$(git -C "$ROOT" show "origin/main:${LEDGER_REL}")"
  cur_ledger="$(cat "$ROOT/${LEDGER_REL}")"

  local tmp_main tmp_out
  tmp_main="$(mktemp)"
  tmp_out="$(mktemp)"
  printf '%s' "$main_ledger" >"$tmp_main"

  node -e "
  const fs = require('node:fs');
  const dry = process.argv[3] === '1';
  const main = fs.readFileSync(process.argv[1], 'utf8');
  let cur = fs.readFileSync(process.argv[2], 'utf8');
  const end = '<!-- MOI_LEDGER_FROZEN_SNAPSHOT_END -->';
  const iMain = main.indexOf(end);
  const iCur = cur.indexOf(end);
  if (iMain === -1 || iCur === -1) throw new Error('frozen markers missing');
  const mainPrefix = main.slice(0, iMain + end.length);
  const curPrefix = cur.slice(0, iCur + end.length);
  if (mainPrefix !== curPrefix) {
    if (!dry) {
      cur = mainPrefix + cur.slice(iCur + end.length);
      fs.writeFileSync(process.argv[2], cur);
    }
    console.log('ledger: would restore frozen snapshot prefix from origin/main');
  } else {
    console.log('ledger: frozen prefix already matches main');
  }
  " "$tmp_main" "$ROOT/${LEDGER_REL}" "$DRY_RUN"

  log "ledger: validate fragments (layer a+c)"
  if [[ "$FORCE_LEGACY" -eq 0 ]]; then
    run node "$ROOT/architecture/scripts/moi/moi-ledger-validate.mjs"
  else
    run node "$ROOT/architecture/scripts/moi/moi-ledger-validate.mjs" --skip-ci-policy
  fi

  if [[ "$WRITE_LEDGER" -eq 1 ]]; then
    log "ledger: render --write (reconcile commit)"
    run node "$ROOT/architecture/scripts/moi/moi-ledger-render.mjs" --write
    run node "$ROOT/architecture/scripts/moi/moi-ledger-validate.mjs"
  else
    log "ledger: render dry-run OK (use --write-ledger for reconcile commit)"
    run node "$ROOT/architecture/scripts/moi/moi-ledger-render.mjs" >/dev/null
  fi
  rm -f "$tmp_main" "$tmp_out"
}

recover_locks() {
  run git -C "$ROOT" fetch origin main
  local mb pkg="$ROOT/backend/package.json"
  mb="$(git -C "$ROOT" merge-base HEAD origin/main)"
  local tbase tours ttheirs
  tbase="$(mktemp)"; tours="$(mktemp)"; ttheirs="$(mktemp)"
  git -C "$ROOT" show "${mb}:backend/package.json" >"$tbase" 2>/dev/null || echo '{}' >"$tbase"
  cp "$pkg" "$tours"
  git -C "$ROOT" show "origin/main:backend/package.json" >"$ttheirs"
  local tmerged
  tmerged="$(mktemp)"
  node "$ROOT/architecture/scripts/mce/mce-package-json-merge.mjs" "$tbase" "$tours" "$ttheirs" "$tmerged"
  if cmp -s "$pkg" "$tmerged"; then
    log "locks: backend/package.json already merged"
  else
    log "locks: writing merged backend/package.json"
    if [[ "$DRY_RUN" -eq 0 ]]; then
      cp "$tmerged" "$pkg"
    fi
    log "locks: run npm install + npm ci in backend/ (pinned Node) to refresh lockfile"
  fi
  rm -f "$tbase" "$tours" "$ttheirs" "$tmerged"
}

recover_guard() {
  local script="$ROOT/backend/scripts/ops/update-production-database-guard-bundle-manifest.sh"
  [[ -f "$script" ]] || { echo "missing $script" >&2; exit 1; }
  log "guard: regenerate production-database-guard-bundle manifest"
  run bash "$script"
}

case "$MODE" in
  ledger) recover_ledger ;;
  locks) recover_locks ;;
  guard) recover_guard ;;
  all)
    recover_ledger
    recover_locks
    recover_guard
    ;;
  *) echo "invalid --mode $MODE" >&2; exit 1 ;;
esac

log "done (mode=$MODE dry_run=$DRY_RUN)"