#!/usr/bin/env bash
# VO5B differential — identical disposable PostgreSQL infra on main vs PR via isolated git worktrees.
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
HARNESS="${REPO_ROOT}/backend/scripts/test/vo5b-disposable-infra-harness.sh"
MAIN_SHA="${VO5B_MAIN_SHA:-0886d3a155ef67017380d46821918c9a28d31084}"
PR_SHA="${VO5B_PR_SHA:-$(git -C "${REPO_ROOT}" rev-parse HEAD)}"
EVIDENCE_DIR="${VO5B_EVIDENCE_DIR:-/opt/cursor/artifacts/vo5b-p4a-differential}"
mkdir -p "${EVIDENCE_DIR}"

if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  printf '[vo5b-differential] SKIP: docker daemon unavailable; run on GitHub Actions master-dashboard-certification or agent with Docker\n'
  printf '[vo5b-differential] USE_CI=1 hint: gh workflow run master-dashboard-certification.yml --ref %s\n' "${PR_SHA}"
  exit 2
fi

[[ -f "${HARNESS}" ]] || {
  printf '[vo5b-differential] FAIL: missing harness at %s\n' "${HARNESS}" >&2
  exit 1
}

git -C "${REPO_ROOT}" cat-file -e "${MAIN_SHA}^{commit}"
git -C "${REPO_ROOT}" cat-file -e "${PR_SHA}^{commit}"

WT_BASE="$(mktemp -d "${TMPDIR:-/tmp}/vo5b-wt-base.XXXX")"
WT_MAIN="${WT_BASE}/main"
WT_PR="${WT_BASE}/pr"
cleanup_worktrees() {
  git -C "${REPO_ROOT}" worktree remove -f "${WT_MAIN}" 2>/dev/null || true
  git -C "${REPO_ROOT}" worktree remove -f "${WT_PR}" 2>/dev/null || true
  rm -rf "${WT_BASE}"
}
trap cleanup_worktrees EXIT

git -C "${REPO_ROOT}" worktree add --detach "${WT_MAIN}" "${MAIN_SHA}" >/dev/null
git -C "${REPO_ROOT}" worktree add --detach "${WT_PR}" "${PR_SHA}" >/dev/null

run_at_worktree() {
  local wt="$1"
  local sha="$2"
  local label="$3"
  local log="${EVIDENCE_DIR}/${label}-${sha:0:12}.log"
  local sig="${EVIDENCE_DIR}/${label}-${sha:0:12}.signature.txt"
  printf '[vo5b-differential] START %s %s worktree=%s\n' "${label}" "${sha}" "${wt}"
  export CI_PG_CONTAINER="synqdrive-vo5b-pg-${label}"
  export CI_REDIS_CONTAINER="synqdrive-vo5b-redis-${label}"
  bash "${REPO_ROOT}/backend/scripts/test/ci-start-postgres.sh"
  bash "${REPO_ROOT}/backend/scripts/test/ci-start-redis.sh"
  bash "${HARNESS}"
  (
    cd "${wt}/backend"
    npm ci >/dev/null 2>&1
    npx prisma generate >/dev/null 2>&1
    export VO5C_P4A_OFFBOARD_HTTP_PG=1
    set +e
    npm run test:vehicle-onboarding:vo5c-p4a:offboard-http:postgres 2>&1 | tee "${log}"
    echo "EXIT_CODE=${PIPESTATUS[0]}" >>"${log}"
    exit "${PIPESTATUS[0]}"
  ) || true
  {
    echo "sha=${sha}"
    echo "label=${label}"
    grep -E '403|MASTER_VEHICLE|Forbidden|expected|Received|FAIL|PASS' "${log}" | head -40 || true
    tail -n 5 "${log}"
  } >"${sig}"
  printf '[vo5b-differential] WROTE %s\n' "${sig}"
}

run_at_worktree "${WT_MAIN}" "${MAIN_SHA}" main
run_at_worktree "${WT_PR}" "${PR_SHA}" pr

diff -u "${EVIDENCE_DIR}/main-${MAIN_SHA:0:12}.signature.txt" "${EVIDENCE_DIR}/pr-${PR_SHA:0:12}.signature.txt" >"${EVIDENCE_DIR}/vo5b-signature.diff" || true
printf '[vo5b-differential] COMPLETE evidence=%s\n' "${EVIDENCE_DIR}"
cat "${EVIDENCE_DIR}/vo5b-signature.diff"