# VSN P2 — autonomous execution proposal (Cursor Projects)

**Effective only after:** **[`VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md`](VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md)** granted (**G4 + G5 once**). See [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md).

## Coordinator workstream definition

| Field | Value |
|-------|-------|
| `workstream_id` | **`VSN`** (module authority; MOI ledger) |
| `concurrency_group` | `vsn-p2-program` (Coordinator optional umbrella; **not** a second workstream) |
| `repository` | `SYNQDRIVE-alpha` |
| `base_branch` | `main` (reconcile HEAD at each checkpoint) |
| `governance` | [`CURSOR_PROJECTS_COORDINATOR.md`](../../../CURSOR_PROJECTS_COORDINATOR.md) **effective on `origin/main` at execution time** |

## Owner involvement (minimum)

```text
Independent P2 + delta review → STOP AWAIT_OWNER_FINAL_P2_PLAN_REVIEW
Owner: Unified Plan Admission once (G4 + G5 + autonomous merge charter)
  — does NOT grant G3 freeze or deploy
Coordinator: PH1 (HM closeout + prod recon) — no PH3 until PH1+PH2 exit
Coordinator: PH2 → PH3 → … → PH8 via phase merge gates (§9)
Independent technical/security review: PH2 tooling, PH3, PH5 M4, PH6, PH8.3
Owner: G3 catalog scope when freeze claims needed (separate)
Owner: Deploy instruction (DSRG) only
```

**Removed:** repeated Owner G5 arms per phase (PH3, PH5, PH6, …).

## Worker admission pattern

1. **One phase branch** per merge unit: `cursor/vsn-p2-ph{N}-{topic}-a21b`.
2. Each Worker prompt cites: [`VSN_P2_EXECUTION_MATRIX.md`](VSN_P2_EXECUTION_MATRIX.md) subphase(s), `write_scope`, forbidden paths (HM tree, unauthorized DIMO processors).
3. **Merge authority:** Coordinator §9 + phase row in autonomy reconciliation §2 — exact-HEAD CI; **no** autonomous deploy.
4. **MOI:** append fragment per milestone; no frozen `PROGRESS_LEDGER` hand-edits.

## Write scope manifest (template)

```yaml
allowed_paths:
  - backend/src/modules/vehicle-intelligence/vehicle-signal-intelligence/**
  - backend/prisma/migrations/*vsn*
  - frontend/src/master/intelligence/**
  - frontend/src/i18n/translations/master.intelligence.vsn.*
  - architecture/vehicle-signal-intelligence/**
forbidden_paths:
  - backend/src/modules/high-mobility/**
  - backend/src/workers/processors/dimo-snapshot.processor.ts  # unless DIMO-owned slice admitted
  - .github/workflows/**  # unless Coordinator infra slice admitted
```

## Risk controls

- Feature flags default **OFF** for materialization and UI.
- Append-only mapping revisions.
- Rollback = revision pointer + flag disable (master plan §6).
- **No DIMO-only path:** PH3 blocked until PH2 phase complete.