# MCE-P1 — Ledger decoupling (smallest viable)

**Owner decision:** OD-MCE-P0-01 (**ADOPTED**). **Depends on:** P0 audit [#2738](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2738). **Blocks:** reliable unblock of #2717 / #2732 / #2727 ledger conflicts.

## Goal

Parallel workstream PRs contribute **only** append-only `ledger/events/{WORKSTREAM}/**/*.json` (`moi.ledger.event.v1`). **Frozen snapshot** (`MOI_LEDGER_FROZEN_SNAPSHOT_*`) and **generated tail** (`MOI_LEDGER_GENERATED_*`) are not edited on ordinary feature branches.

## Surfaces (unchanged semantics)

| Surface | Writer (after P1) | Validator |
|---------|-------------------|-----------|
| Frozen snapshot | Coordinator / **explicitly authorized** reconcile PR only (not label-only) | Human review + CI diff gate |
| `ledger/events/**` | Owning workstream | `moi-ledger-validate.mjs` |
| Generated tail | `moi-ledger-render.mjs` output only | Hash + body match (`validateLedgerAgainstFragments`) — **only** on authorized reconcile PRs |

## Validation decoupling (mandatory — three layers)

| Layer | What it validates | When it runs | Ordinary fragments-only PR |
|-------|-------------------|--------------|----------------------------|
| **(a) Canonical event validation** | `moi.ledger.event.v1` schema, path ownership, duplicate `event_id`, historical immutability of fragments | Every PR touching `ledger/events/**` | **PASS** without `PROGRESS_LEDGER.md` in diff — **do not weaken** schema, duplicates, ownership, or integrity checks |
| **(b) Deterministic on-demand render** | `moi-ledger-render.mjs` dry-run / `workflow_dispatch` | Coordinator or operator; not bundled in feature PRs | Not required to commit render output |
| **(c) Committed render consistency** | Generated tail hash ↔ fragment union (`validateLedgerAgainstFragments`) | **Only** PRs **explicitly authorized** as reconcile/render commits | **Not** required on ordinary PRs (ledger file may match `main` tail while fragments add) |

**Binding:** A `moi-reconcile` (or similar) **label alone** must **never** authorize frozen snapshot edits. Reconcile PRs require **admission + declared scope** (Coordinator reconcile workstream or Owner instruction), not label-only bypass.

## Implementation units (P1 — not started)

| Unit | Scope (paths) | Acceptance |
|------|---------------|------------|
| **P1-U1** | Document + Coordinator template: PR checklist “no `PROGRESS_LEDGER.md` in feature diff” | MCE evidence; Coordinator §26 aligned |
| **P1-U2** | CI fail-closed: frozen zone or generated-block edits require **explicit reconcile PR admission** — labels **insufficient** | Workflow or script under `architecture/scripts/moi/`; green on fragments-only PR **without** ledger file diff |
| **P1-U3** | **On-demand render** preference: `workflow_dispatch` / documented `moi-ledger-render.mjs --write` in **reconcile PR only** | Render PR pattern in LEDGER_FRAGMENT_INCREMENTAL_ROLLOUT |
| **P1-U4** | Open PR transition: playbook for #2717/#2732/#2727 — drop branch snapshot edits, keep fragments, reconcile from `main` frozen | [`ACTIVE_WORKSTREAM_RECOVERY.md`](ACTIVE_WORKSTREAM_RECOVERY.md) |
| **P1-U5** | **MANDATORY:** CI/path decoupling so `moi-ledger-validate` runs on fragment-only PRs and enforces layer **(a)** without requiring `PROGRESS_LEDGER.md` modifications; layer **(c)** enforced only on authorized reconcile PRs | Fragments-only PR merges with **zero** ledger markdown diff; reconcile PR still fails closed on hash mismatch |

## Open PR transition (fail-closed)

1. Merge or rebase `origin/main`.
2. Resolve `PROGRESS_LEDGER.md` by **taking `main` frozen snapshot** (no manual row surgery).
3. Union branch + `main` fragments; run `node architecture/scripts/moi/moi-ledger-validate.mjs`.
4. Render tail in **Coordinator reconcile PR** (preferred) or single follow-up commit after Owner admits P1.
5. Re-run P2B.5 on new HEAD.

## Tests (planned)

| Test | Type |
|------|------|
| `ledger-lib.test.mjs` | Existing unit — extend if frozen-zone guard added |
| PR fixture: fragments-only diff | **PASS** layer (a) with **no** `PROGRESS_LEDGER.md` change |
| PR fixture: frozen edit with label only (no reconcile admission) | **FAIL** |
| PR fixture: authorized reconcile PR with render | **PASS** layers (a)+(c) |
| **Parallel-branch merge proof** | Two branches each add **independent valid** fragments under distinct `event_id`s; merge to integration branch **without** either branch editing central ledger narrative → union validates; single reconcile render produces consistent tail |
| Invalid schema fragment | **FAIL** (regression — run [49537201047](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49537201047) class) |

## Rollback

Revert P1-U2 CI guard and checklist only; fragments + validators remain. Frozen snapshot discipline reverts to social contract.

## Metrics

| Indicator | Target |
|-----------|--------|
| Feature PRs touching `PROGRESS_LEDGER.md` frozen zone | → **0** (ordinary workstreams) |
| `#2717`-class merge-tree conflicts on ledger | → **0** after transition + P3 |
| `moi-ledger-validate` failure rate | No increase vs baseline |

## Cross-workstream impact

- **HM / BILLING / STI / SUB:** use workstream subdirs under `ledger/events/`; no cross-namespace fragment writes.
- **Coordinator:** owns reconcile PRs for generated tail; no `PROGRESS_LEDGER.md` edits in planning/audit PRs.