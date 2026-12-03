#!/usr/bin/env bash
# Canonical release-isolation checks (aligned with vehicle-detail-production-readiness workflow).
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$REPO_ROOT"
HEAD_SHA="$(git rev-parse HEAD)"
echo "HEAD_SHA=${HEAD_SHA}"
set -euo pipefail
bash -n backend/scripts/ops/lib/vps-production-replica.lib.sh
bash -n backend/scripts/ops/vps-production-replica-topology.config.sh
bash -n backend/scripts/ops/vps-replica-post-deploy-verify.selftest.sh
bash -n backend/scripts/ops/vps-multi-replica-deploy.selftest.sh
bash backend/scripts/ops/vps-replica-post-deploy-verify.selftest.sh
bash backend/scripts/ops/vps-multi-replica-deploy.selftest.sh
node --test backend/scripts/ops/vps-multi-replica-deploy.util.test.mjs
(cd backend && npm ci && npx prisma generate && npm run build)
(cd frontend && npm ci && npm run build)