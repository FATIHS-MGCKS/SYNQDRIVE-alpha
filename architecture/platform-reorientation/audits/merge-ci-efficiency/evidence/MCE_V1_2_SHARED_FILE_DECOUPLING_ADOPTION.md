# MCE V1.2 — Shared file decoupling adoption (Billing / HM / Master Dashboard)

**Do not** restart admitted workstreams or activate future streams from this note.

## When integrating with `main`

1. **Package conflicts** — prefer `bash architecture/scripts/mce/mechanical-conflict-recover.sh --mode packages --dry-run` then without `--dry-run`. For unmerged `package.json`, recovery uses **git index stages** (not conflict markers).
2. **Locks** — after a validated `package.json` merge only: `--refresh-locks --verify-npm-ci` (Node **20**, same as certification workflow). Never hand-edit `*.manifest.sha256`.
3. **New backend test suites** — add `backend/scripts/test/workstreams/definitions/<id>.workstream.json` + registry entry; run via `npm run test:workstream -- --workstream <id>`. **Do not** add per-suite npm script pins unless CI contract requires it.
4. **Ledger / reconcile** — unchanged from #2757 / V1.1: fragments-only PRs; central ledger only via v2 reconcile admission.

## Pilot workstream

- ID: `mce-pilot` (smoke only — not a substitute for domain certification matrices).