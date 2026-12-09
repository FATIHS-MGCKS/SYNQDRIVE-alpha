# P3-PR3 — Independent review (scheduled cancellation)

| Field | Value |
|-------|-------|
| Reviewer role | Independent (not implementer) |
| Review date | 2026-12-09 |
| Verdict | **PASS** |
| Head SHA | `762bacac4ea0b2081c151d9d9329491fc0814a1b` |
| Branch | `cursor/billing-p3-scheduled-cancel-42a5` |
| Base | `main` @ `7d22e19dd29733bfeabced937f9135e99ea7e416` |
| Implementer evidence | `architecture/billing-saas/evidence/P3_PR3_SCHEDULED_CANCELLATION_2026-12-09.md` |

## Scope under review

Per P3-PR3 / OD-SCHED-01:

1. `cancelled_at` column + immutability trigger
2. Effective-window guard v4 excludes cancelled futures from overlap/future-slot invariants
3. Published-version guard v4 allows scheduled cancellation + predecessor `effective_to` restoration
4. `cancelScheduledPriceVersion` + `POST .../cancel-scheduled` (MASTER_ADMIN; delegate denied)
5. PG: WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES regression
6. Out of scope: HTTP draft DELETE (P3-PR4), Stripe deactivation

## Contract alignment (`EFFECTIVE_WINDOW_AND_SCHEDULING.md`)

| Requirement | Assessment |
|-------------|------------|
| Sole future published row cancellable before `effectiveFrom` | **Met** — service checks + restored predecessor |
| `cancelled_at` immutable; `ARCHIVED` + marker | **Met** — SQL + PG immutability test |
| Cancelled rows excluded from window chain | **Met** — `billing_guard_effective_windows_v4` |
| `SCHEDULED_PRICE_CANCELLATION_UNSAFE` on ambiguous/ref state | **Met** — reference + predecessor cardinality |
| No external mapping deactivation | **Met** — no Stripe calls in cancel path |

## IAM

HTTP security spec extends delegate-denial pattern to `cancel-scheduled`. **PASS**.

## Residuals (non-blocking)

| ID | Note |
|----|------|
| R1 | `publishVersion` future detection uses in-memory `cancelled_at`; aligns with v4 trigger at commit. |

## Verdict rationale

**PASS** — P3-PR3 delivers OD-SCHED-01 cancellation with immutable `cancelled_at`, DB guard extension, authority + HTTP wiring, and mandatory WINDOW-* disposable PG coverage without draft DELETE or production cutover claims.