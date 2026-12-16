# MCE V1.1 — Shared file coordination (no new locks)

Extends [`MCE_P3_RECOVERY_PLAYBOOK.md`](MCE_P3_RECOVERY_PLAYBOOK.md).

## Hot paths

| Path | Coordinator action |
|------|-------------------|
| `backend/package.json` / lock | Single owning PR per dependency bump; use `mce-package-json-merge.mjs` on integrate |
| `frontend/package.json` / lock | Same; never mix unrelated workspace dep changes |
| `backend/prisma/schema.prisma` + migrations | Serialize; one migration chain per merge window |
| `*.manifest.sha256` under `backend/scripts/test/` | Regenerate in the **same** PR that changes guarded bundles |

## Mechanical recovery

```bash
# inspect only
bash architecture/scripts/mce/mechanical-conflict-recover.sh --mode all --dry-run
# ledger row union on integrate branch (not foreign incident branches)
bash architecture/scripts/mce/mechanical-conflict-recover.sh --mode ledger --write-ledger
```

**Reject** semantic incompatible merges (duplicate migration names, conflicting entitlement flags) — mechanical scripts cannot guess intent.

## Bundle related edits

Prefer one PR for: scope doc + implementation + evidence fragments + independent reviews when governance allows. **Do not** fold unrelated product runtime into admin/evidence PRs (classifier fail-closed).