# HM-P8-C — Deploy attestation (coupled release @ 93b68c41)

| Field | Value |
|-------|-------|
| **Release** | `20261221012452_v4994` |
| **Requested deploy SHA** | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| **Owner authorization** | **APPROVED_COUPLED** — Owner decision binds HM closeout to this consolidated Alpha deploy (includes non-HM scope in the same release) |
| **Redundant deploy** | **NO** — repository attestation only; no agent-initiated production release in this workstream |
| **Production validated** | **NOT_CLAIMED** — awaits P8-D simulator certification within declared scope |

## Verdict (P8 vocabulary)

**`DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION`** — application release @ Owner SHA **verified on VPS** with healthy replicas and current migrations. **Partial P8-C** — does **not** claim full HM-P8 exit or `HM_SIMULATOR_CERTIFIED_WITHIN_DECLARED_SCOPE`.

## VPS verification (read-only, 2026-12-22)

| Check | Result |
|-------|--------|
| `current` HEAD | `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` |
| Replica health | `:3001` / `:3002` HTTP 200 on `/api/v1/health` |
| Public health | `https://app.synqdrive.eu/api/v1/health` → `ok` |
| Migrations | Up to date (476) — see [`HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md`](HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md) |

## Exact-HEAD CI attestation (`93b68c41`)

GitHub check runs @ `93b68c410fb1d845ca393e8881fcc7a6b8a624fc` (fetched 2026-12-22):

| Check | Conclusion | Workflow run |
|-------|------------|----------------|
| CI gate (all critical jobs) | **success** | [50691745341](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50691745341) (job `156432057483`) |
| CI gate (all critical jobs) | **success** | [50691745312](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50691745312) (job `156429015319`) |
| CI gate (Trip FSM critical jobs) | **success** | [50691745317](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50691745317) |
| CI gate (Master Dashboard certification) | **success** | [50691745258](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50691745258) |
| validate-module-registry | **success** | [50691745397](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50691745397) |

**Summary:** 64/64 check runs **success** @ deploy SHA (no failures).

## APPROVED_COUPLED narrative (repository)

Owner **APPROVED_COUPLED** documents that deploy `93b68c41` intentionally bundles HM-capable platform code with contemporaneous non-HM workstreams already on `main` at release time (including Billing cutover operations prep, Master Dashboard P8/P9 program seals, and related platform changes since HM-P8-A reconcile `f05c3cca6`). HM-P8-A Step 2 coupling detection is satisfied by explicit Owner disposition — **not** an silent HM-only deploy claim.

**Explicit denials in this attestation:** no instruction to mutate Stripe LIVE, arm paid HM, change HM env/credentials on VPS, or interfere with STI/SUB/PRS autonomous workstreams.

## VO ten release gates (post-deploy disposition)

| # | Gate | Disposition |
|---|------|-------------|
| 1 | Production + release SHA | **MET** |
| 2 | CI green on release SHA | **MET** (this document) |
| 3 | Migration compatibility | **MET** |
| 4 | Legacy fleet inventory | **MET** (OWN-6 counts — [`HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md`](HM_P8B_OWN6_LEGACY_FLEET_INVENTORY_2026-12-22.md)) |
| 5 | Registration/billing invariants (runtime) | **PARTIAL** — canonical HM flag **on**; **0** HM activations observed |
| 6 | Replica config consistency | **MET** |
| 7 | Rollback documented | **MET** (repository runbooks); not exercised |
| 8 | Owner deploy authorization | **MET** — `APPROVED_COUPLED` + deploy SHA pin |
| 9 | Controlled cutover | **MET** — deploy occurred; live HM env + canonical flag recorded |
| 10 | Production smoke / simulator | **NOT MET** — P8-D **HOLD** |

## HM-F-023

**PARTIAL → documented** — production SHA, CI, migrate, and inventory evidence archived; remains **OPEN** on gate 10 until P8-D execution.

## Related evidence

- P8-B read-only audit: [`HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md`](HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md)
- P8-D plan (not executed): [`plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md`](../plans/HM_P8D_SIMULATOR_EXECUTION_PLAN_2026-12-22.md)