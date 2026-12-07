# F09 — Contract consistency and phase dependencies (binding)

## Resolved contradictions

| Topic | Binding rule | Phase |
|-------|--------------|-------|
| Delete vs archive | `DeleteDraftPriceVersion` deletes row; never ARCHIVED | P3 |
| Counter table | `billing_price_book_version_counters` (`price_book_id`, `next_version_number`) | P3 migration |
| Counter init | `next = MAX(version_number)+1` per book at migration | P3 |
| Pre-counter version reuse | Historical rows may have gaps only after P3 deletes; **no new reuse** after counter live | P3 |
| Delete before counter | **Forbidden** in production until P3 migration + deploy complete | P3 |
| lockVersion | **Only** `lock_version` column semantics (SAVE_DRAFT_AND_DUPLICATION) | P2 migration |
| createDraft concurrency | P2: advisory lock + max+1 + 409; P3: replaces allocation with counter | P2 then P3 |
| SaveDraft composite API | **P2** backend before **P6** UI | P2 → P6 |
| Publish outbox insert | **P2** same tx as publish | P2 |
| Stripe catalog consumer | **P5** (after outbox exists) | P5 |
| RC-14 assignable validator | **P4** before safe delete claims completeness; P3 delete checks refs but P4 closes subscription assign DRAFT | P3+P4 |
| Legacy PATCH/PUT | Delegate to SaveDraft internals P2–P6; remove P7 | P2–P7 |
| S-4 IAM | OWN-04: no expansion; **negative tests** delegate denied on pricebook routes, allowed on catalog routes | P7 security matrix |
| Mixed replicas | New routes fail closed on old binary; DB triggers forward-only | deploy runbook |

## Rolling deploy compatibility

1. Deploy P2 (lockVersion column default 0) — old app ignores column
2. Deploy P3 counter + delete route — old app lacks DELETE route (404)
3. Deploy P4 subscription validator — old assign paths patched in same release
4. Deploy P5 workers — outbox consumers new
5. Deploy P6 UI — requires SaveDraft API

No phase may weaken PR #2543 tests.