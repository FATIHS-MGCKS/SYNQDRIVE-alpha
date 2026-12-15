# STI-P2 — Shared foundation execution plan (CBE-GATE-SF1)

**Package:** STI-PLAN-A02  
**Gate:** `CBE-GATE-SF1` per `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`

## STI foundation contributions

| SF1 criterion | STI deliverable | PR |
|---------------|-----------------|-----|
| SF1-1 | Consume sealed `cbe.lifecycle-command.v1` / `cbe.outbox.subscription-changed.v1` (review; SUB owns type exports) | STI-P2-PR-003 |
| SF1-2 | Acknowledge exclusive ownership in this master plan pack | this operation |
| SF1-3 | **WebhookLifecycleAdapter** → SUB lifecycle ingress; **no** direct subscription SSOT writes | STI-P2-PR-003 |
| SF1-4 | Outbound sync listener `aggregateId` + migration/flag path | STI-P2-PR-003 |

## Non-circular execution sequence

1. **STI-P2-PR-001** — API version pin, TEST/LIVE isolation checks (`STI-F001`, `STI-F008`, `STI-F019`). *No SF1 dependency.*
2. **STI-P2-PR-002** — Webhook ingress: signature verification, durable dedup, DLQ enqueue (`STI-F006`, `STI-F007`). *Depends on PR-001 only.*
3. **SUB milestone (peer)** — Lifecycle ingress HTTP/port + command handler (SUB-owned; parallel after contracts merged on `main`).
4. **STI-P2-PR-003** — Adapter invokes SUB commands; sync listener origin gate + `aggregateId` fix (`STI-F002`, `STI-F003`, `STI-F009`, `STI-F021`). *Requires PR-002 + SUB ingress readiness + sealed contracts.* **Merge admission does not require SF1 already certified** — PR-003 **is** an SF1 contribution.
5. **Joint SF1 certification (`CBE-GATE-SF1`)** — Follows successful PR-003 (+ SUB ingress evidence, CAT-01/02). Repository-level; **no production deploy** required.

**Rule:** Steps 1–2 **must not** depend on SF1 certified. Step 4 **must not** list SF1 as its own prerequisite. Dependent financial slices (PR-010+) **require SF1 certified** before implementation admission.

Machine-readable graph: `STI_P2_FOUNDATION_DEPENDENCY_GRAPH.json`.

## Webhook adapter design obligations (OD-005)

- Map Stripe subscription/invoice/customer events → **lifecycle commands** (SUB schema).
- Propagate **event origin** (`webhook` vs `outbox` vs `reconciliation`) on every command.
- **Stale event** policy: monotonic `updated` / version fields; drop or queue stale with audit.
- **Duplicate prevention:** idempotency keys = Stripe event id + type; align with SUB ingress dedup.
- **Transaction boundaries:** project read-only Stripe payload → enqueue command in same DB transaction where applicable; never write commercial subscription rows from adapter.

## Outbound sync listener

- Fix **local UUID vs Stripe subscription id** on outbox consumer (`STI-F003`).
- **Feedback-loop prevention:** if command origin is webhook-projection, skip redundant `updateStripeSubscription` unless SUB explicitly requests provider push (`STI-F002`).
- Reconciliation path may force push when SUB command marks `providerResyncRequired`.

## Confirmed defects vs unverified runtime

| Finding | Classification | Plan treatment |
|---------|----------------|----------------|
| STI-F002 | REGRESSION_RISK | Implement origin gate; loop not proven in prod |
| STI-F003 | DEFECT (aggregateId) | Code fix in PR-003 |
| STI-F021 | INTENTIONAL_MODELING_WITH_DISPLAY_RISK | Display lag risk documented; adapter reduces dual-path |

## Producer/consumer readiness

| Producer | Consumer | Readiness signal |
|----------|----------|------------------|
| STI webhook ingest | STI adapter | PR-002 deployed |
| STI adapter | SUB lifecycle ingress | SUB ingress integration test green |
| SUB outbox | STI sync listener | CAT-02 + aggregateId migration |
| STI sync listener | Stripe API | Test Mode auth + PR-001 pin |

## Milestone evidence (implementation)

- Contract tests CAT-01, CAT-02
- PostgreSQL integration: duplicate webhook + outbox delivery
- Architecture review checklist SF1-1–SF1-4