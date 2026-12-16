# MCE ledger hotfix — independent security review

**Date:** 2026-12-16 (Europe/Berlin)

## Threat model

- **Stale reconciliation bypass:** Mitigated by v2 admission requiring `target_pull_request` + `ledger_base_sha`; shared reusable JSON removed.
- **Frozen snapshot tamper:** Unchanged — `allows_frozen_snapshot_edit` gate; label bypass still ignored.
- **Fragment integrity:** Layer (a) unchanged — schema, duplicates, path ownership.

## Fail-closed

- Ordinary PR touching admission or ledger without reconcile scope → **FAIL**
- Push with ledger edit and zero/new admission → **FAIL**
- Wrong PR number on admission → **FAIL**

## Out of scope

No MOI reactivation, no CI bypass, no prod or GitHub settings changes.