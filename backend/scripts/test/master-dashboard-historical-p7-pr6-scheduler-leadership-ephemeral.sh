#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
log() { printf '[master-dashboard-historical-p7-pr6-scheduler-leadership] %s\n' "$*"; }
log 'P7-SCHED-01 — dual-replica in-process election + historical scheduler guard proof'
npx jest master-dashboard-historical-scheduler-leadership.p7-pr6.integration.spec.ts --runInBand
log 'completed successfully'