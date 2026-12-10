# PDI — Cross-workstream coordination protocol

Refreshed baseline: `main` @ `b449559859ff4e40ace06e40e77354d90975e2b7` (2026-12-10).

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
| Shared Prisma | any migration | Multi | `PhysicalDevice*` | High | WORKSTREAM_BLOCKER |
| MA FEUX | ongoing | MAUX | DetailDrawer pattern | Medium | NON_BLOCKING |
| i18n | global | i18n | PDI keys only | Low | NON_BLOCKING |

**ACTIVE_WORKSTREAMS_DISCOVERED:** 12+ (refresh before each phase per protocol below).

## Coordinator protocol (8 steps)

1. `git fetch origin main`; list open PRs touching `physical-device-inventory`, `schema.prisma`, `iam-mfa`, `vehicles-operational`, `master/physical-device-inventory`.
2. Compare planned write scope with [`PDI_PR_WRITE_OWNERSHIP_MATRIX.md`](PDI_PR_WRITE_OWNERSHIP_MATRIX.md).
3. Parallelize only non-overlapping paths (P3 backend ∥ F-008 if different files).
4. Serialize shared files (`schema.prisma`, hub.tsx) across PRs.
5. Open coordination notes in dependency plan when IAM or VO extension required — **do not edit their branches**.
6. Record evidence in phase completion artifact.
7. Rebase admitted integration branch on latest `main` before merge authorization.
8. Re-run mandatory CI on **exact remote PR HEAD** after rebase.

**Forbidden:** Autonomous merge of non-PDI PRs; OEM→warehouse auto-create; provider credential mutation; billing rule changes; VDC state machine in PDI module.