# Shared file conflict hotspot matrix

Classification **A–E** per [`CURRENT_STATE.md`](CURRENT_STATE.md). Evidence: incident PRs, `git merge-tree`, and 30-day merge sample.

| File / pattern | Class | Conflict drivers | Parallel workstream guidance | Incident touch |
|----------------|-------|------------------|------------------------------|----------------|
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` (frozen snapshot) | **D** | Multiple projects append milestone rows in same table | Prefer **ledger fragments** + render for new rows; avoid editing frozen zone in feature PRs | **#2717** — only merge-tree conflict; HM row regression in diff |
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` (MOI generated block) | **A** | Render from `ledger/events/**` | Append JSON events per workstream; run `moi-ledger-validate` | #2717 updates `fragment_count` + sha256 |
| `architecture/merge-orchestration-infrastructure/ledger/events/**` | **A** | Disjoint subtrees per workstream (`BILLING-KPI/`, `HM/`, `MCE/`) | Namespace by folder; validate in CI | #2717, #2732 |
| `backend/package.json` + `backend/package-lock.json` | **B** | New npm scripts / deps | Rebase winner; rerun lockfile if both add scripts | #2717, #2727 |
| `frontend/package.json` + `frontend/package-lock.json` | **B** | FE test targets / deps | Same as backend | #2727 (indirect via certification) |
| `backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256` | **B** | Any new backend test script path | Regenerate manifest on branch after rebase | #2717, #2727 |
| `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md` (registry) | **C** | Registry row metadata | Single PR per registry fact change | Not in incident set |
| `frontend/src/master/components/ChangesView.tsx` | **C** | Large append-only changelog | Serialize platform changelog PRs or append-only tail | Not in incident set |
| `backend/prisma/schema.prisma` + `backend/prisma/migrations/**` | **C** | Schema migrations | **Single lane** per migration epoch | Not in incident set |
| Module authority `CURRENT_STATE.md` / ledgers | **C** | Substantive doc updates | Same-PR rule per `Architectur-Updates.mdc` | HM/Billing authorities parallel risk |
| `.github/workflows/*.yml` | **E** | Global CI behavior | Owner-gated; not feature PR parallel edits | Fan-out driver |
| `backend/scripts/test/pricebook-publish-postgres-ci.sh` | **C** | Billing Postgres CI orchestration | Coordinate with Billing KPI streams | #2717 |
| Master Dashboard contracts under `backend/src/modules/platform-admin/master-dashboard-read-model/**` | **C** | Port SHA / schema JSON | Cross-project: Billing KPI + MAD-V2 | #2717, #2727 |
| Architecture shared authorities (`architecture/**/AGENT_CONTRACT.md`) | **C** | FEUX / governance | Docs-only PRs can still conflict on `main` churn | UNKNOWN frequency |

## Cross-project overlap (Billing × HM × Master Admin)

```
                    PROGRESS_LEDGER (D)
                           |
        +------------------+------------------+
        |                  |                  |
   BILLING-KPI          HM-P3-*           MAD-P6-*
   fragments (A)      fragments (A)    impl + guard (B/C)
        |                  |                  |
        +--------+---------+---------+--------+
                 |                   |
          package.json (B)    master-dashboard CI (E)
```

## Recommended merge order (evidence-only suggestion — not execution)

1. Rebase **#2732** / **#2727** / **#2717** onto current `main` (ascending conflict risk).
2. Resolve **#2717** `PROGRESS_LEDGER` by taking `main` frozen HM/POPS rows + applying only BILLING-KPI fragment render delta.
3. Regenerate prod DB guard manifest after rebase on each impl PR.