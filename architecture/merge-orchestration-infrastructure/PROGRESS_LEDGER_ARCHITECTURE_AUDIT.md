# MOI — Progress Ledger architecture audit (P0-E)

## Canonical authority

| Artifact | Role |
|----------|------|
| [`architecture/platform-reorientation/PROGRESS_LEDGER.md`](../platform-reorientation/PROGRESS_LEDGER.md) | **Canonical** platform append-only ledger |
| [`architecture/platform-reorientation/README.md`](../platform-reorientation/README.md) | Points to ledger |
| Workstream-local ledgers (e.g. `architecture/prospects/PROGRESS_LEDGER.md`) | **Supplementary**; platform row still required per Architectur-Updates |

## Readers / writers / validators

| Actor | Operation |
|-------|-----------|
| All substantive platform PRs | **Append** row(s) at table bottom |
| Agents / Coordinator | Must not rewrite frozen rows |
| `bash architecture/scripts/validate-module-registry.sh` | Registry consistency; **does not** validate ledger row uniqueness |
| Humans / reviewers | Manual review of append-only discipline |
| CI | **No** dedicated PROGRESS_LEDGER merge-conflict prevention |

## Conflict mechanism

Markdown table + simultaneous edits → Git textual conflicts at **tail**. Frozen snapshot rows increase file size but do not prevent tail contention.

## Evaluated architectures (preserve history)

| Model | Pros | Cons | MOI assessment |
|-------|------|------|----------------|
| **A — Monolithic ledger (status quo)** | Simple navigation; single file | **Proven hotspot** | Retain **view** layer |
| **B — Per-workstream fragment files** | Disjoint write scopes (`ledger/fragments/HM/*.md`) | Requires canonical generator | **Recommended** append target |
| **C — Immutable event records (JSON/YAML)** | Unique IDs; duplicate detection | Tooling investment | **Recommended** machine source |
| **D — Generated canonical view** | Agents read one file; writers touch fragments | Build step in CI | **Recommended** read path |
| **E — Branch-per-workstream ledger PRs** | Serializes writes | Latency; process overhead | Optional stopgap |

**Recommended hybrid (MOI-OD-006):**

- Writers append **only** to `architecture/platform-reorientation/ledger-events/{WORKSTREAM_ID}/{uuid}.md` (or `.json`) with schema: `id, ts, workstream, pr, head_sha, merge_sha, merge_status, evidence_link`.
- CI or `scripts/render-progress-ledger.sh` regenerates **`PROGRESS_LEDGER.md`** (deterministic sort) — **read-only** generated sections marked.
- Validator: duplicate `id` detection, required fields, no deletion of historical events.
- **Backward compatibility:** Keep existing table as generated output; frozen rows copied verbatim into event archive once during migration.

## Does not compete with

Module authorities, Coordinator contract, or Master Plan — ledger remains **evidence navigation**, not product semantics.