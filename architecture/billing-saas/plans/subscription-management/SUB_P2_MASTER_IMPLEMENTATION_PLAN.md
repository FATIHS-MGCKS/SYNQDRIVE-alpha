# SUB-P2 — Master implementation plan (planning only)

**Workstream:** SUB — Subscription & Contract Management  
**Operation:** `SYNQDRIVE_SUB_P2_MASTER_IMPLEMENTATION_PLAN`  
**Closeout:** `SYNQDRIVE_SUB_P2_TARGETED_MASTER_PLAN_CLOSEOUT` (MP-SUB-01 … MP-SUB-10)  
**Status:** Certified planning pack — **IMPLEMENTATION_AUTHORIZED=NO**  
**Coordinator governance:** V1.2 **ACTIVE** on `main` (activation PR [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691), merge `ba664ba2a16c425e5449fdf3113763b40d57ec4b`); §24–29 binding — not V1.1-only.

## Mission

Translate approved CBE-P3 coordinated target architecture, nine Owner decisions, and thirty SUB-P1 findings into bounded phases and independently executable PR slices suitable for Cursor Projects after explicit Owner Plan Admission.

## Canonical authorities (read-first)

- `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P3_COORDINATED_TARGET_ARCHITECTURE.md`
- `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P3_SUB_MASTER_PLAN_HANDOFF.md`
- `architecture/billing-saas/audits/subscription-management/SUB_P1_AUDIT_MANIFEST.md`
- `architecture/billing-saas/contracts/cbe/`
- STI peer plan: `architecture/billing-saas/audits/stripe-integration/STI_P2_MASTER_IMPLEMENTATION_PLAN.md` (PR [#2730](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2730) — alignment gate before Owner Plan Admission)

## Phase model (CBE A–E)

| Phase | SUB-P2 subphases | Gate |
|-------|------------------|------|
| **A — Commercial integrity** | PH-A-CONTRACT, PH-A-LIFE, PH-A-OUTBOX, PH-A-SF1 | SF1 producers; joint cert PR-005 |
| **B — Access & policy** | PH-B-BRIDGE, PH-B-CPA, PH-B-GUARD, PH-B-MIG, PH-B-IAM, PH-B-DUN, PH-B-FREE | After **CBE-GATE-SF1** (except IAM parallel after SF1) |
| **C — Pricing & discounts** | PH-C-DISC, PH-C-PRICE | After SF1; STI discount projection |
| **D — Billing UX** | PH-D-UX, PH-D-I18N | After read APIs; mirrors via STI |
| **E — Certification** | PH-E-E2E, PH-E-SEC, PH-E-ACC, PH-E-REL | T3/Test Mode/production gates separate |

## Shared foundation (non-circular)

**Producers:** SUB-P2-PR-001–004, STI-P2-PR-001–003.  
**Certification:** SUB-P2-PR-005 + CAT-01/02 after STI adapter wires to SUB ingress.  
**Consumers:** SUB-P2-PR-010+ and financial slices require **CBE-GATE-SF1**.  
Production deployment is **not** required to pass repository-level SF1 when documented migration/flag path satisfies SF1-4.

Detail: `SUB_P2_SF1_FOUNDATION_EXECUTION_PLAN.md`.

## Deliverables index

See `SUB_P2_PLAN_MANIFEST.md`.

## Peer alignment

`SUB_P2_STI_PEER_ALIGNMENT_REGISTER.md` + `SUB_P2_STI_DEPENDENCY_AND_HANDOFF_REGISTER.md`.  
`JOINT_SUB_STI_PLAN_READINESS=PENDING` until **PA-01** bilateral graph sign-off (STI-P2 PR #2730 **merged** @ `ef8c38bb77603bcb98df0c3b2737ede39ab2c791`).  
**Implementation PR count (closeout):** 31 + `SUB-P2-PR-099` documentation boundary (32 total).  
**Discount dependency:** `SUB-P2-PR-029` → `MILESTONE-SUB-DISCOUNT-COMMAND` → `STI-P2-PR-010` (acyclic combined graph).

## Prohibitions (this operation)

No runtime code, migrations, Stripe mutations, production access, deploy, autonomous merge, or Owner Plan Admission.
