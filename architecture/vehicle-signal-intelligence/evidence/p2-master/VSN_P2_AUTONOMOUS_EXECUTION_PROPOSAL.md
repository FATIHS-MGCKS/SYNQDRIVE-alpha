# VSN P2 — autonomous execution proposal (Cursor Projects)

**Effective only after:** Owner **P2 Plan Admission** (G4) + **G5 IMPLEMENTATION_AUTHORIZED** for scoped phases.

## Coordinator workstream definition

| Field | Value |
|-------|-------|
| `workstream_id` | `VSN-P2` |
| `repository` | `SYNQDRIVE-alpha` |
| `base_branch` | `main` (post-#2804) |
| `concurrency_group` | `vsn-p2-program` (optional umbrella) |

## Worker admission pattern

1. **One phase branch** per admitted slice: `cursor/vsn-p2-ph{N}-{topic}-a21b`.
2. Each Worker prompt **must** cite: `VSN_P2_EXECUTION_MATRIX.md` subphase, `write_scope`, and forbidden paths (HM tree, DIMO processors).
3. **Merge authority:** Coordinator §9 — exact-HEAD CI, no autonomous deploy.
4. **MOI:** append fragment per milestone; **no** `PROGRESS_LEDGER` hand-edits in generated regions.

## Suggested autonomous sequence (minimal Owner interrupts)

```text
Owner: P2 plan admission (once)
Owner: G5 arm PH1–PH2 (inventory + recon)
  → Workers PH1 + PH2 (parallel lanes per DAG)
Owner: G5 arm PH3 (registry) — optional G3a subset doc if freeze planned later
  → Workers PH3; parallel PH4.1 start
Owner: G5 arm PH5 per module list (from PH5.2 audit)
  → One module per Worker
Owner: G5 arm PH6 after PH3.4 + G1b scheduled
  → FE Worker PH6
Owner: G3 catalog subset + freeze (if production catalog claims needed)
  → Worker G3a seed only
Coordinator: PH7 + PH8 + independent review
Owner: Deploy instruction (DSRG)
```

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
  - backend/src/workers/processors/dimo-snapshot.processor.ts  # unless explicit DIMO-owned slice
  - .github/workflows/**  # unless Coordinator infra slice admitted
```

## Model policy

Per Coordinator **V1.3 model policy** on branch until Owner merge: use admitted model tiers for Workers; Reviewer pass at PH8.

## Risk controls

- Feature flags default **OFF** for materialization and UI.
- Append-only mapping revisions.
- Rollback = revision pointer + flag disable (see master plan §6).