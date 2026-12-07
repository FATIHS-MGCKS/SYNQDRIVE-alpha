# F07 — Effective window, publication, and scheduled versions

## Terminology

| Field | Role |
|-------|------|
| `effectiveFrom` (draft) | operator intent; editable in DRAFT only |
| `publishedAt` | first successful publish instant; immutable |
| `effectiveFrom` (published) | start of commercial validity window; **immutable after publish** (F04) |
| `effectiveTo` | end of validity; set by supersede; nullable = open-ended |

**Derived SCHEDULED:** `ACTIVE` ∧ `publishedAt` set ∧ `effectiveFrom > now()`.

## Per price book invariants (at most one “current billable” pointer)

For resolver + assignable picker at `assignAt = now()`:

- At most **one** version satisfies `ACTIVE` ∧ `effectiveFrom <= now` ∧ (`effectiveTo` null ∨ `effectiveTo > now`).
- Additional `ACTIVE` rows with `effectiveFrom > now()` are **future-scheduled** catalog versions (allowed).

Publishing MUST NOT create overlapping open-ended windows for the same book.

## Publish successor scenarios

Let `V_cur` = current billable ACTIVE, `V_new` = draft publishing with `transitionAt = T`.

| Case | Rule |
|------|------|
| `T <= now()` (immediate or backdated) | `V_new` becomes billable now; prior billable archived or `effectiveTo=T` per PR #2543 (`supersedeNow`) |
| `T > now()` (future) | `V_new` → ACTIVE with `effectiveFrom=T`; prior keeps `effectiveTo=T` but may remain ACTIVE until T (PR #2543 scheduled semantics) — **preserve regression tests** |
| Second future publish `V_f2` with `T2` before existing future `V_f1` (`T_f1`) | **Do not** auto-cancel `V_f1`; reject if windows overlap (`effectiveTo`/`effectiveFrom` conflict) with 409 `PRICE_SCHEDULE_CONFLICT` unless owner extends contract with explicit stack ordering |
| Successor after existing future | `V_f1.effectiveTo = min(existing effectiveTo, T_new)` when contiguous; reject gaps that leave no billable version at some instant |
| Equal `T` | tie-break by **lower** `versionNumber` remains billable at `T`; second publish gets 409 `PRICE_TRANSITION_TIMESTAMP_COLLISION` |
| Backdated `T` in past | allowed if `T >= publishedAt` of versions being superseded; reject if `T` before any still-referenced version’s `effectiveFrom` |

**Owner decision OD-SCHED-01 (required before P2 if product demands stacked future versions):** whether multiple non-contiguous future ACTIVE rows are allowed or single-future-queue only. Until decided, binding rule is **single future scheduled ACTIVE per book** (second future publish ⇒ 409).

## Expired ACTIVE

If `effectiveTo <= now()` while `status=ACTIVE`: derived display **EXPIRED**; not assignable; not billable; P2 job may archive to `ARCHIVED` (metadata-only transition).

## Cancellation of scheduled version

Operator command `CancelScheduledPriceVersion` (P3): only if `ACTIVE` ∧ `effectiveFrom > now()` ∧ no subscription scheduled solely to that version; sets `ARCHIVED` + audit. Does not rewrite unrelated schedules.

## PR #2543

All existing 7 disposable PG supersede cases MUST remain PASS after scheduling rules tighten.