# HM-P1 cross-workstream dependency and write-scope matrix

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 4 |
| **Refresh** | 2026-12-10 @ `main` `1091533de` |

## Write ownership (P1 = HM authority docs only)

| Path / symbol class | Owner | HM-P1 touch |
|---------------------|-------|-------------|
| `architecture/high-mobility/**` | HM authority | **YES** — contracts, evidence, ledgers |
| `backend/src/modules/high-mobility/**` | HM module | **NO** (P2+) |
| `backend/prisma/schema.prisma` | Shared — phase owners | **NO** |
| Vehicle Onboarding case/activation | VO authority | **READ** — cite NC-04 |
| Billing pricebook / Stripe | Billing P3–P7 | **READ** — NC-10.4 |
| Master Dashboard / MA shell | Platform admin FEUX | **NO** |
| VDC / DIMO telemetry | Owning authorities | **READ** — NC-06 |
| `frontend/src/master/**` HM views | MA + HM | **NO** (P6) |

## Active concurrent workstreams (do not collide)

| Workstream | Protect | HM action |
|------------|---------|-----------|
| Billing P3–P7 | Prisma billing tables, services | No schema edits; refresh `main` before P7 |
| Master Dashboard P2C+ | Dashboard components | Disjoint — HM-P6 only |
| Users / IAM #2554 closeout docs | IAM authority | No IAM writes |
| Vehicle Onboarding V2B | Case services, harness | Coordinate P3 only |
| VDC | Connectivity projection | Coordinate P5/P4 |

Open PR scan: run `gh pr list --state open` at phase kickoff; HM-P1 branch touches **only** `architecture/high-mobility/**` and platform ledger append paths.

## P8 prerequisites (explicit)

| Prerequisite | Evidence |
|--------------|----------|
| Production HM cohort / config unknown | HM-F-012 |
| Stripe LIVE vs TEST on server unknown | Plan §9; P8-B |
| Billing certified version for P7 | Billing admission ledger rows |
| VO PR9 production attestation | HM-F-023 |