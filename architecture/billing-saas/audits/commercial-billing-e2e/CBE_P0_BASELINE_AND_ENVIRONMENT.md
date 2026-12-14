# CBE P0 — Baseline and environment

| Field | Value |
|-------|-------|
| Discovery date (Europe/Berlin) | 2026-12-14 |
| Latest remote `main` SHA (closeout verify) | `a75cd36a743d362789b9a49f17cb3dede5dfebad` |
| P0 discovery baseline (unchanged) | `3df2b60d96c02e0f56fafb5c0b191b3635d019d9` |
| Discovery baseline SHA | `3df2b60d96c02e0f56fafb5c0b191b3635d019d9` |
| P7 integrated cert merge SHA (ledger) | `c274ab90746eb2a089c59904f7e8158c58be5dfb` ([#2628](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2628)) |
| Admitted P3–P7 plan SHA | `9993e65488c151a2612f809ce45091c00ade1635` |
| KPI amendment docs merge (#2602) | `063940c27efac99b7bd80c5956a72040442ec9e8` |
| KPI final prep merge (#2701) | `92cb0c05b7fcf885443c0c11a29cbfafdd0738ca` |

## State separation (mandatory)

| Layer | Status | Evidence |
|-------|--------|----------|
| **Repository implementation** | P3–P7 **merged** on `main`; additional commits through `3df2b60d9` (KPI authorization docs, HM) | `PROGRESS_LEDGER.md`, git log |
| **Repository certification** | P7 **`RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`**; dev integrated cert complete | `BILLING_P7_RELEASE_READY_ATTESTATION_2026-12-11.md` |
| **Deployment** | **UNVERIFIED** for billing delta since P7; no new production deploy authorized in P0 | DSRG; `OD-RELEASE-AUTH` not satisfied in-repo |
| **Runtime verification** | **UNVERIFIED** for Owner-reported F.S Mobility Services behaviors; P1R read-only exposure dated 2026-12-08 | `P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md` |

## Production SHA

| Source | SHA | Trust |
|--------|-----|-------|
| P1R assessment (2026-12-08) | `1f8e09136a367354eb57c309d3b20152e50e30f5` | Historical sanitized read-only |
| DSRG P4B16 audit snapshot | `2b89f7466836b81a4ba344138d0ad9817c5d14ee` (LIVE_RELEASE_SHA) | Historical attestation doc |
| DSRG production baseline (Gate A era) | `7f47c9f5b5e35c425deb3c2b6bdaed9df73e5c7c` | Historical `backend.env` grep |
| **Current production @ P0** | **UNVERIFIED** | No new production SSH authorized |

**PRODUCTION_BASELINE_VERIFIED:** **NO** (P0 prohibition on new production access).

**PRODUCTION_EVIDENCE_DEFERRED:** **YES** — runtime parity, drift quantification, and F.S Mobility reproduction require separate Owner-authorized production or staging evidence. Do **not** infer drift magnitude from repository merge state alone.

**REPOSITORY_PRODUCTION_DRIFT_STATUS:** **UNVERIFIED** (deferred; historical docs suggest behind but not confirmed at closeout).

## Open billing-related branches / PRs (sample)

| PR | State | Note |
|----|-------|------|
| [#2707](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2707) | OPEN | BILLING-KPI-PR1 port binding |
| [#2706](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2706) | OPEN | KPI Phase B attestation docs |
| [#966](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/966)–[#974](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/974) | OPEN draft | Master Admin 2B.x remediation docs |
| [#194](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/194) | OPEN | Stripe Connect baseline docs |

## Feature flags and config (documented)

| Name | Documented default / note |
|------|---------------------------|
| `BILLING_STRIPE_SYNC_ON_LIFECYCLE_ENABLED` | On unless `false` |
| `BILLING_RECONCILIATION_SCHEDULER_ENABLED` | Scheduler gated |
| `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` | Must be explicit `true` for v2 consumer |
| `STRIPE_ENVIRONMENT` / `STRIPE_ALLOW_TEST_IN_PRODUCTION` | See `stripe-environment-separation` remediation |
| `STRIPE_CONNECT_*` | Rental Connect — separate from SaaS |

## Stripe SDK

| Item | Value |
|------|-------|
| npm `stripe` | `^17.7.0` (`backend/package.json`) |
| Platform webhook route | `POST /api/v1/webhooks/stripe` |
| Connect webhook route | `POST /api/v1/webhooks/stripe-connect` |

## Pending migrations

All Prisma migrations through `20261210100000_billing_pricebook_p5_mapping_account_identity` and earlier billing wave are **in repository** on `main`. Whether each is **applied on production** is **UNVERIFIED**.

## Deploy gates (unchanged)

- CI gate mandatory for deploy (`cloud-agent-deploy.sh`)
- `OD-RELEASE-AUTH` / Owner deploy instruction required
- P7 attestation explicitly denies autonomous production rollout