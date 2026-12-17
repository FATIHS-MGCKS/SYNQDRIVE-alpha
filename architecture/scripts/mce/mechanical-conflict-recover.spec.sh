#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SCRIPT="$ROOT/architecture/scripts/mce/mechanical-conflict-recover.sh"
chmod +x "$SCRIPT"

"$SCRIPT" --help >/dev/null

set +e
node --test "$ROOT/architecture/scripts/mce/mce-package-json-merge.test.mjs" \
  "$ROOT/architecture/scripts/mce/mce-v1-2-acceptance.test.mjs" \
  "$ROOT/architecture/scripts/mce/mce-v1-3-acceptance.test.mjs" \
  "$ROOT/architecture/scripts/mce/mce-lock-recovery-logic.test.mjs" \
  "$ROOT/backend/scripts/test/workstreams/run-workstream.test.mjs"
exit $?