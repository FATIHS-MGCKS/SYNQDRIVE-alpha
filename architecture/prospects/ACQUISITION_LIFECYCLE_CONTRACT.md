# PRS — acquisition lifecycle contract

**Owner:** PRS-OD-005 (Option B — not advanced lifecycle)

## Proposed canonical statuses (technical parameters)

**Primary funnel:** `NEW`, `QUALIFIED`, `CONTACTED`, `INTERESTED`, `DEMO_SCHEDULED`, `DEMO_COMPLETED`, `OFFER_SENT`, `NEGOTIATION`, `CONVERTED`

**Alternatives / terminal:** `ON_HOLD`, `LOST`, `DISQUALIFIED`

Status **names** subject to i18n keys; English identifiers above are implementation proposal.

## Separation of concerns

| Concern | Stored separately |
|---------|-------------------|
| Acquisition lifecycle | `Prospect.status` + history |
| Research freshness | snapshot metadata |
| AI job | `ProspectAiResearchJob.status` |
| Lead score | `ProspectLeadScore` version |
| Manual priority | `Prospect.priority` enum |
| Contact eligibility | `ProspectContactEligibility` per channel |

## Transition rules (pattern)

- Backend-owned state machine service; invalid transition → `409 INVALID_LIFECYCLE_TRANSITION`.
- Non-linear paths allowed (e.g. `NEW` → `INTERESTED` with permission `prospects.lifecycle.override`).
- `CONVERTED` requires successful conversion linkage (org id) — distinct from subscription active.
- `ON_HOLD` may resume to prior active status recorded in history.

## Legacy enum mapping

| Current `ProspectStatus` | Initial mapping |
|--------------------------|-----------------|
| NEW | NEW |
| CONTACTED | CONTACTED |
| QUALIFIED | QUALIFIED |
| NEGOTIATION | NEGOTIATION |
| CONVERTED | CONVERTED |
| LOST | LOST |

Expanded states added via migration with default mapping rules in P3.

## Audit

Every transition → `ProspectLifecycleTransition` with actor, reason code optional, timestamp.