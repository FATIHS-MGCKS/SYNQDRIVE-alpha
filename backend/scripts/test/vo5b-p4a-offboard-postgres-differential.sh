#!/usr/bin/env bash
# VO5B differential — run VO5C P4A offboard HTTP postgres security test on main vs PR under identical disposable infra.
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
MAIN_SHA="${VO5B_MAIN_SHA:-0886d3a155ef67017380d46821918c9a28d31084}"
PR_SHA="${VO5B_PR_SHA:-$(git -C "${REPO_ROOT}" rev-parse HEAD)}"
EVIDENCE_DIR="${VO5B_EVIDENCE_DIR:-/opt/cursor/artifacts/vo5b-p4a-differential}"
mkdir -p "${EVIDENCE_DIR}"

if ! command -v docker >/dev/null 2>&1; then
  printf '[vo5b-differential] SKIP: docker unavailable; run on GitHub Actions master-dashboard-certification or agent with Docker\n'
  printf '[vo5b-differential] USE_CI=1 hint: gh workflow run master-dashboard-certification.yml --ref %s\n' "${PR_SHA}"
  exit 2
fi

git -C "${REPO_ROOT}" cat-file -e "${MAIN_SHA}^{commit}"
git -C "${REPO_ROOT}" cat-file -e "${PR_SHA}^{commit}"

ORIGINAL_REF="$(git -C "${REPO_ROOT}" symbolic-ref -q HEAD || true)"
ORIGINAL_HEAD="$(git -C "${REPO_ROOT}" rev-parse HEAD)"
STASHED=0

cleanup_git() {
  if [[ -n "${ORIGINAL_REF}" ]]; then
    git -C "${REPO_ROOT}" checkout "${ORIGINAL_REF}" >/dev/null 2>&1 || true
  else
    git -C "${REPO_ROOT}" checkout --detach "${ORIGINAL_HEAD}" >/dev/null 2>&1 || true
  fi
  if [[ "${STASHED}" == "1" ]]; then
    git -C "${REPO_ROOT}" stash pop >/dev/null 2>&1 || true
  fi
}
trap cleanup_git EXIT

if [[ -n "$(git -C "${REPO_ROOT}" status --porcelain)" ]]; then
  git -C "${REPO_ROOT}" stash push -u -m "vo5b-differential-autostash" >/dev/null
  STASHED=1
fi

run_at_sha() {
  local sha="$1"
  local label="$2"
  local log="${EVIDENCE_DIR}/${label}-${sha:0:12}.log"
  local sig="${EVIDENCE_DIR}/${label}-${sha:0:12}.signature.txt"
  printf '[vo5b-differential] START %s %s\n' "${label}" "${sha}"
  git -C "${REPO_ROOT}" checkout --detach "${sha}" >/dev/null
  export CI_PG_CONTAINER="synqdrive-vo5b-pg-${label}"
  export CI_REDIS_CONTAINER="synqdrive-vo5b-redis-${label}"
  bash "${REPO_ROOT}/backend/scripts/test/ci-start-postgres.sh"
  bash "${REPO_ROOT}/backend/scripts/test/ci-start-redis.sh"
  bash "${REPO_ROOT}/backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh"
  (
    cd "${REPO_ROOT}/backend"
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

run_at_sha "${MAIN_SHA}" main
run_at_sha "${PR_SHA}" pr

diff -u "${EVIDENCE_DIR}/main-${MAIN_SHA:0:12}.signature.txt" "${EVIDENCE_DIR}/pr-${PR_SHA:0:12}.signature.txt" >"${EVIDENCE_DIR}/vo5b-signature.diff" || true
printf '[vo5b-differential] COMPLETE evidence=%s\n' "${EVIDENCE_DIR}"
cat "${EVIDENCE_DIR}/vo5b-signature.diff"