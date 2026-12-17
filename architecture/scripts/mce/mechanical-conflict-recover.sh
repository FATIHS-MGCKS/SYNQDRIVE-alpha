#!/usr/bin/env bash
# MCE P3 + V1.2 — idempotent mechanical conflict recovery (ledger / packages / guard).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
LEDGER_REL="architecture/platform-reorientation/PROGRESS_LEDGER.md"
MODE="all"
DRY_RUN=0
WRITE_LEDGER=0
FORCE_LEGACY=0
REFRESH_LOCKS=0
VERIFY_NPM_CI=0
PKG_PATHS=(backend/package.json frontend/package.json)

usage() {
  echo "usage: mechanical-conflict-recover.sh --mode ledger|locks|packages|guard|all [--dry-run] [--write-ledger] [--force-legacy] [--refresh-locks] [--verify-npm-ci]" >&2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) MODE="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    --write-ledger) WRITE_LEDGER=1; shift ;;
    --force-legacy) FORCE_LEGACY=1; shift ;;
    --refresh-locks) REFRESH_LOCKS=1; shift ;;
    --verify-npm-ci) VERIFY_NPM_CI=1; shift ;;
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
  local main_ledger
  main_ledger="$(git -C "$ROOT" show "origin/main:${LEDGER_REL}")"

  local tmp_main
  tmp_main="$(mktemp)"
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
  rm -f "$tmp_main"
}

lock_needs_recovery() {
  local lock_rel="$1"
  if git -C "$ROOT" ls-files -u -- "$lock_rel" | grep -q .; then
    return 0
  fi
  if [[ "$REFRESH_LOCKS" -eq 1 || "$VERIFY_NPM_CI" -eq 1 ]]; then
    return 0
  fi
  return 1
}

reconcile_lockfile() {
  local rel_pkg="$1"
  local dir lock_rel lock_dir
  dir="$(dirname "$rel_pkg")"
  lock_rel="${dir}/package-lock.json"
  lock_dir="$ROOT/$dir"
  if [[ ! -f "$lock_dir/package.json" ]]; then
    return 0
  fi
  if ! lock_needs_recovery "$lock_rel"; then
    return 0
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "packages: dry-run would reconcile $lock_rel (npm install + verify)"
    return 0
  fi
  log "packages: reconciling $lock_rel (npm install; Node 20 toolchain)"
  (cd "$lock_dir" && npm install)
  if [[ "$VERIFY_NPM_CI" -eq 1 ]]; then
    log "packages: verify npm ci in $dir"
    (cd "$lock_dir" && npm ci)
  fi
}

merge_one_package_json() {
  local rel="$1"
  local abs="$ROOT/$rel"
  local dir name lock
  dir="$(dirname "$rel")"
  name="$(basename "$rel")"
  if [[ "$name" == package.json ]]; then
    lock="package-lock.json"
  else
    lock=""
  fi

  if [[ ! -f "$abs" ]] && ! git -C "$ROOT" ls-files -u -- "$rel" | grep -q .; then
    log "packages: skip missing $rel"
    return 0
  fi

  local tmerged
  tmerged="$(mktemp)"
  local use_index=0
  if git -C "$ROOT" ls-files -u -- "$rel" | grep -q .; then
    use_index=1
    log "packages: merging $rel from git index stages (1=base,2=ours,3=theirs)"
    if [[ "$DRY_RUN" -eq 1 ]]; then
      node "$ROOT/architecture/scripts/mce/mce-package-json-merge.mjs" --from-index "$rel" "$tmerged" >/dev/null || {
        rm -f "$tmerged"
        return 1
      }
    else
      node "$ROOT/architecture/scripts/mce/mce-package-json-merge.mjs" --from-index "$rel" "$tmerged"
    fi
  else
    log "packages: three-way merge $rel (merge-base / branch / origin/main)"
    local mb tbase tours ttheirs
    mb="$(git -C "$ROOT" merge-base HEAD origin/main)"
    tbase="$(mktemp)"
    tours="$(mktemp)"
    ttheirs="$(mktemp)"
    git -C "$ROOT" show "${mb}:${rel}" >"$tbase" 2>/dev/null || echo '{}' >"$tbase"
    cp "$abs" "$tours"
    git -C "$ROOT" show "origin/main:${rel}" >"$ttheirs" 2>/dev/null || echo '{}' >"$ttheirs"
    node "$ROOT/architecture/scripts/mce/mce-package-json-merge.mjs" "$tbase" "$tours" "$ttheirs" "$tmerged"
    rm -f "$tbase" "$tours" "$ttheirs"
  fi

  if [[ -f "$abs" ]] && cmp -s "$abs" "$tmerged"; then
    log "packages: $rel already reconciled"
    rm -f "$tmerged"
    if [[ -n "$lock" ]]; then
      reconcile_lockfile "$rel"
    fi
    return 0
  fi

  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "packages: dry-run would write $rel"
    rm -f "$tmerged"
    if [[ -n "$lock" ]]; then
      reconcile_lockfile "$rel"
    fi
    return 0
  fi

  cp "$tmerged" "$abs"
  rm -f "$tmerged"
  log "packages: wrote merged $rel"

  if [[ -n "$lock" ]]; then
    reconcile_lockfile "$rel"
    if [[ "$REFRESH_LOCKS" -eq 0 && "$VERIFY_NPM_CI" -eq 0 ]] && ! lock_needs_recovery "${dir}/${lock}"; then
      log "packages: $rel changed — pass --refresh-locks [--verify-npm-ci] to update $dir/$lock"
    fi
  fi
}

recover_packages() {
  run git -C "$ROOT" fetch origin main
  for rel in "${PKG_PATHS[@]}"; do
    merge_one_package_json "$rel"
  done
}

recover_locks() {
  REFRESH_LOCKS=0
  recover_packages
}

recover_guard() {
  local script="$ROOT/backend/scripts/ops/update-production-database-guard-bundle-manifest.sh"
  [[ -f "$script" ]] || { echo "missing $script" >&2; exit 1; }
  log "guard: regenerate production-database-guard-bundle manifest (no hand-edited hashes)"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    node "$ROOT/architecture/scripts/mce/mce-sha256-manifest-regen.mjs" --dry-run
  else
    bash "$script"
  fi
}

case "$MODE" in
  ledger) recover_ledger ;;
  locks) recover_locks ;;
  packages) recover_packages ;;
  guard) recover_guard ;;
  all)
    recover_ledger
    recover_packages
    recover_guard
    ;;
  *) echo "invalid --mode $MODE" >&2; exit 1 ;;
esac

log "done (mode=$MODE dry_run=$DRY_RUN)"