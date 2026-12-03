#!/usr/bin/env bash
# VO5B differential — identical disposable Postgres/Redis infra for main vs PR head.
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${REPO_ROOT}"
export VO5C_P4A_OFFBOARD_HTTP_PG=1
export CI_PG_CONTAINER="${CI_PG_CONTAINER:-synqdrive-vo5b-pg}"
export CI_REDIS_CONTAINER="${CI_REDIS_CONTAINER:-synqdrive-vo5b-redis}"

bash backend/scripts/test/ci-start-postgres.sh
bash backend/scripts/test/ci-start-redis.sh
bash backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh

cd backend
npm ci
npx prisma generate
set +e
npm run test:vehicle-onboarding:vo5c-p4a:offboard-http:postgres 2>&1 | tee "${TMPDIR:-/tmp}/vo5b-p4a-offboard-postgres.log"
CODE=${PIPESTATUS[0]}
set -e
echo "VO5B_EXIT_CODE=${CODE}"
exit "${CODE}"