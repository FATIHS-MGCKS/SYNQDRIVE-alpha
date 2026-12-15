#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SCRIPT="$ROOT/architecture/scripts/mce/mechanical-conflict-recover.sh"
chmod +x "$SCRIPT"

"$SCRIPT" --help >/dev/null

set +e
node --test "$ROOT/architecture/scripts/mce/mce-package-json-merge.test.mjs"
exit $?