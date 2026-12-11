# PDI — Cross-workstream coordination protocol

Refreshed baseline: `main` @ `b449559859ff4e40ace06e40e77354d90975e2b7` (refresh before each phase).

## Collision matrix (summary)

| Workstream | PR ref | Authority | Read dep | Write conflict | Block class |
|------------|--------|-----------|----------|----------------|-------------|
| Master Dashboard V2 | #2601 area | Platform Admin | KPI optional | Low | NON_BLOCKING |
| Billing | #2603 merged | Billing | None | Low | NON_BLOCKING |
| HM P2 | #2595 | HM / VO | Intel bindings read | Medium | COORDINATION |
| VO V2B | #2528, #2509 | Vehicle Onboarding | Search, projections | Medium | COORDINATION (picker) |
| Users & IAM | #2436 | Users & Invites | MFA, plate policy | Medium | PHASE_SPECIFIC |
| VDC | — | VDC | Runtime link read-only | High conceptual | FORBIDDEN merge |
| DIMO | — | DIMO Integration | Mirror read | Low | NON_BLOCKING |
| APDS / VSI | #2407 | APDS / VSI | Intel URLs | Low | NON_BLOCKING |
| Shared Prisma | unrelated migration | Multi | `PhysicalDevice*` only if touched | High **if PDI tables changed** | **NON_BLOCKING** unless PDI-incompatible |
| MA FEUX | ongoing | MAUX | DetailDrawer pattern | Medium | NON_BLOCKING |
| i18n | global | i18n | PDI keys only | Low | NON_BLOCKING |

**ACTIVE_WORKSTREAMS_DISCOVERED:** 12+ (refresh before each phase).

## Prisma / schema blocker precision (PLAN-GAP-006)

| Situation | Classification | PDI Coordinator action |
|-----------|----------------|-------------------------|
| Unrelated concurrent migration on `main` | **NON_BLOCKING** | Continue P3–P8; do not global-HOLD |
| Shared contract read change (VO search, IAM MFA) | **COORDINATION_REQUIRED** | Consume contract; do not edit foreign branches |
| Migration alters `PhysicalDevice*` incompatible with PDI MVP | **PHASE_HOLD** (affected phase) | Rebase plan; Owner if scope change |
| New PDI requirement needs schema | **Owner scope decision** | STOP implementation; no silent migration |

**MVP:** No Prisma schema change unless separately approved.

## Coordinator protocol (8 steps)

1. `git fetch origin main`; list open PRs touching `physical-device-inventory`, `schema.prisma`, `iam-mfa`, `vehicles-operational`, `master/physical-device-inventory`.
2. Classify each `schema.prisma` PR per table above — **not** automatic global block.
3. Compare planned write scope with [`PDI_PR_WRITE_OWNERSHIP_MATRIX.md`](PDI_PR_WRITE_OWNERSHIP_MATRIX.md).
4. Parallelize only non-overlapping paths (P3A ∥ P3B when files disjoint).
5. Serialize shared files (`schema.prisma` when PDI-owned, hub.tsx, serializer mappers).
6. Open coordination notes in dependency plan when IAM or VO extension required — **do not edit their branches**.
7. Record evidence in phase completion artifact.
8. Re-run **mandatory** repository CI on **exact remote PR HEAD** after rebase (branch protection requirements — not numeric success-count thresholds).

**Forbidden:** Autonomous merge of non-PDI PRs; OEM→warehouse auto-create; provider credential mutation; billing rule changes; VDC state machine in PDI module.