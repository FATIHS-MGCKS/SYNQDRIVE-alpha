# MCE-P1 Coordinator PR checklist (ledger fragments-only)

Use on every workstream PR before push (Coordinator §26 alignment).

- [ ] PR diff **does not** include `architecture/platform-reorientation/PROGRESS_LEDGER.md` unless this is an explicit **reconcile** PR.
- [ ] Milestone evidence lives in **`ledger/events/{WORKSTREAM_ID}/**`** JSON fragments only.
- [ ] Reconcile PRs add **one new** `evidence/reconcile-admissions/{admission_id}.json` (schema **v2**, `target_pull_request`, `ledger_base_sha`) — **labels alone are insufficient**. **Do not** use the retired shared admission file.
- [ ] Frozen snapshot zone edits require `allows_frozen_snapshot_edit: true` on admission JSON.
- [ ] Rendered generated tail changes only in reconcile PRs (`moi-ledger-render.mjs --write`), never hand-edited.
- [ ] CI **moi-ledger-validate** green on exact head before merge request.

Incident branches (#2732 → #2727 → #2717): drop branch ledger narrative edits; keep fragments; reconcile from current `main` per [`ACTIVE_WORKSTREAM_RECOVERY.md`](../ACTIVE_WORKSTREAM_RECOVERY.md).