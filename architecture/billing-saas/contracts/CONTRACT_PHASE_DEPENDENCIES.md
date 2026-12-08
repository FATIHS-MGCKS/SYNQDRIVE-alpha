# F09 / G08 — Contract, compatibility, and release dependencies

## Resolved contradictions

| Topic | Binding rule | Phase |
|-------|--------------|-------|
| Delete vs archive | `DeleteDraftPriceVersion` deletes row; never ARCHIVED | P3 |
| Counter table | `billing_price_book_version_counters` (`price_book_id`, `next_version_number`) | P3 migration |
| Counter init | existing books: `next = MAX(version_number)+1` at migration; new books: atomic counter row `next=1` | P3 |
| Pre-counter version reuse | Historical rows may have gaps only after P3 deletes; **no new reuse** after counter live | P3 |
| Delete before counter | **Forbidden** in production until P3 migration + deploy complete | P3 |
| lockVersion | **Only** `lock_version` column semantics (SAVE_DRAFT_AND_DUPLICATION) | P2 migration |
| createDraft concurrency | P2: advisory lock + max+1 + 409; P3: replaces allocation with counter | P2 then P3 |
| SaveDraft composite API | **P2** backend before **P6** UI | P2 → P6 |
| Publish outbox insert | **P2** same tx as publish | P2 |
| Stripe catalog consumer | **P5** (after outbox exists) | P5 |
| RC-14 assignable validator | **P4** before safe delete claims completeness; P3 delete checks refs but P4 closes subscription assign DRAFT | P3+P4 |
| Legacy PATCH/PUT | Delegate to SaveDraft internals from P2 through P6; remove in P7 | P2–P7 |
| S-4 IAM | OWN-04: no expansion; **negative tests** delegate denied on pricebook routes, allowed on catalog routes | P7 security matrix |
| Mixed mutation replicas | **Forbidden** during P2 cutover; externally enforced full old-mutator outage required | release gate |

## Legacy PATCH/PUT before P6

- Before the P2 backend is active, legacy endpoints retain current behavior; this is a known unsafe state and is not certified for concurrent editing.
- P2 introduces one atomic internal `saveDraftAuthority`. Composite SaveDraft calls it directly; legacy PATCH/PUT adapters must call it too through P6 and are removed in P7.
- A request without `lockVersion` never silently bypasses optimistic concurrency. During the bounded compatibility window it returns 428 `DRAFT_REVISION_REQUIRED`, except a server-created trusted migration command carrying an explicit expected revision.
- The old frontend does not send an explicit revision and is therefore **not compatible**
  with an admitted P2 write backend. Development may merge P2 before P6, but production
  mutation admission remains closed until the P6 frontend and every P2+ backend capability
  are deployed together and the handshake succeeds.
- P6 switches frontend to composite SaveDraft only after every admitted backend supports it.
  New frontend against old backend is blocked by capability negotiation, not allowed to
  fall back to sequential save. An old cached frontend against P2 receives typed 428 and
  reload guidance; it never receives last-write-wins behavior.

## Counter allocator cutover

1. Full mutation outage stops all old allocators; an application-only barrier is not
   credited because old binaries do not know it.
2. P3 migration initializes `next_version_number = MAX(version_number)+1` while mutations are closed.
3. Counter-aware `CreatePriceBook` creates `next_version_number=1` atomically; missing
   counters fail closed without `MAX+1` fallback.
4. Only counter-aware replicas reopen creation/deletion.
5. Old `MAX+1` allocators are never re-admitted. Counter migration is forward-only.

## Reference and worker activation gates

- Draft deletion stays disabled until G04 RESTRICT FKs, durable references, DB guards, RC-14 writer admission and negative SQL tests are all deployed.
- Before P2 admission, attestation proves all legacy catalog/lifecycle sync listeners,
  outbox workers and scheduler leaders that could consume the new event are stopped.
- P2 persists schema-validated payload-v2 publish facts with immutable target unions while
  the catalog consumer feature gate is **off**; no old consumer may claim them.
- P5 enables the protocol-v2 consumer only after mode/account target validation, parity
  implementation, account-aware mapping migration and idempotent replay tests pass.
- Activation attests consumer protocol version, feature gate, Redis/queue availability and
  scheduler leadership. A worker from an older protocol is drained before activation.

## Schema and rollback compatibility

Additive nullable/defaulted columns may be merged before use, but an application phase
cannot assume them until migration attestation. Trigger/FK tightening, normalized durable
references, the cancellation marker, account-aware mapping identity and counter activation
are forward-only. Rollback means close mutation admission and deploy a forward fix. It
never means re-enable old mutators or replay a payload with an older consumer.

## Development sequencing vs production authorization

P2–P6 labels describe merge/development dependencies. They do **not** authorize a production deployment individually or collectively. Each production release requires:

1. separate owner deployment authorization;
2. P1R evidence classified without UNKNOWN for the affected gate;
3. exact-SHA CI;
4. full-outage/cutover plan for any release changing mutation or event protocols;
5. post-deploy verification.

No phase may weaken PR #2543 tests.