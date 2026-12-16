# MCE V1.1 adoption — Billing, HM, Master Dashboard

**Do not restart in-flight workstreams.** Apply on next push:

1. **Certification freeze** — [`MCE_V1_1_CERTIFICATION_FREEZE_PLAYBOOK.md`](MCE_V1_1_CERTIFICATION_FREEZE_PLAYBOOK.md); avoid mergeable-but-stale sync commits.
2. **Fragments + evidence** — combine `ledger/events/**.json` with `/evidence/*.md` in one PR when possible; expect `evidence_ledger_fast` (P2B5 heavy NOT_APPLICABLE). moi-ledger-validate still required.
3. **Ledger hotfix (#2757)** — no `PROGRESS_LEDGER` / shared admission on feature PRs; reconcile remains isolated with v2 admission.
4. **Shared files** — [`MCE_V1_1_SHARED_FILE_COORDINATION.md`](MCE_V1_1_SHARED_FILE_COORDINATION.md) before touching package.json / prisma / manifests.