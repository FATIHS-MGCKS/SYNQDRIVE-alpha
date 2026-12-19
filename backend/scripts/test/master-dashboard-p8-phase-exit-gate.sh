#!/usr/bin/env bash
# GATE_PHASE_P8_EXIT — jest wiring (structured report via orchestrator args) + P8-I18N rollup.
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/../../.." && pwd)"

cd "${repo_root}/backend"
npx jest master-dashboard-p8-pr7-phase-exit.spec.ts --runInBand "$@"

cd "${repo_root}/frontend"
npm run i18n:check:ci
npx vitest run \
  master-dashboard-v2-ia.p8-pr1-nine-locale \
  master-dashboard-v2-executive.p8-pr2-nine-locale \
  master-dashboard-v2-action-center.p8-pr3-nine-locale \
  master-dashboard-v2-business.p8-pr4-nine-locale \
  master-dashboard-v2-technical.p8-pr5-nine-locale \
  master-dashboard-v2-historical.p8-pr6-nine-locale