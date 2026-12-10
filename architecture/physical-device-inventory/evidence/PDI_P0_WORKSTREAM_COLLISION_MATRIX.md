# PDI-P0 — Workstream collision matrix

**Discovery date:** 2026-12-10 · **Baseline:** `33e456a13`

| Workstream | Active PR / reference | Shared files / contracts | Owning authority | Read deps | Write conflict risk | Dependency direction | Isolation strategy | Blocking? |
|------------|----------------------|--------------------------|------------------|-----------|---------------------|----------------------|--------------------|----------|
| Master Dashboard V2 | PR #2601 `cursor/master-dashboard-p3-pr1-read-model-scaffold-86b3` | `platform-admin` read models; Master shell | Platform Admin | May link to fleet KPIs | Low for P0 docs; Medium for PDI-V2 nav/metrics cards | Dashboard → read-only aggregates | PDI-V2 consumes dashboard contracts; do not embed dashboard scaffold in PDI PR | Non-blocking |
| Billing / Pricebook | PR #2603, #2602 billing branches | `billing.module.ts`, Stripe catalog | Billing SaaS | None on PDI tables | Low | Independent | Keep hardware inventory out of billing quantity rules unless Owner defines device SKUs | Non-blocking |
| Users & Invites / IAM | PR #2436 MFA authority audit | MFA step-up decorators, `MASTER_ADMIN` role | Users & Invites | PDI controllers use same guards | Low | IAM → PDI | PDI-V2 field visibility matrix must align with IAM audit outcomes | Non-blocking (coordinate) |
| High Mobility P2 | PR #2595 webhook inbox | HM modules, VO registration | High Mobility / VO | Provider bindings in PDI intelligence | Medium if PDI mixes HM clearance with hardware | HM → VO; PDI reads links only | Do not store HM credentials in PDI; use existing link read APIs | Non-blocking |
| Vehicle Onboarding V2B | PR #2528, #2509 | `Vehicle`, registration convergence | Vehicle Onboarding | Install picker uses `api.vehicles.listAll` | Medium on assignment semantics | VO owns Vehicle identity | PDI consumes vehicle display DTO; no registration writes | **Coordinate** before assignment UX changes |
| VDC / Connectivity | No open PDI-specific PR | `physical-device-evidence.ts`, connectivity projection | Vehicle & Device Connectivity | Naming collision `PhysicalDevice*` | High if merged concepts | Separate authorities | PDI-V2 must preserve semantic split (see boundaries doc) | **Conceptual gate** |
| VSI / Master Intelligence | Cross-nav hygiene tests | `master-intelligence-url.ts`, PDI panel | Vehicle Signal Intelligence | `admin/master-intelligence/pdi` | Medium on URL params | VSI ↔ PDI read | Reuse P2-F1 cross-link helpers; avoid new param namespaces | Non-blocking |
| DIMO sync | `dimo-vehicle-sync.processor` drift shadow | Mirror tables read by monitoring | DIMO Integration | Identity monitoring loader | Low on schema | DIMO → observation | No PDI write to DIMO tables | Non-blocking |
| Shared Prisma | Any migration PR | `schema.prisma` | Multi-module | `PhysicalDevice*` models | High if concurrent migrations | — | Serialize migrations; PDI-V2 schema in dedicated PR | Blocking only concurrent migration |
| Shared i18n | Global i18n PRs | `frontend/src/i18n/**` | Internationalization | `master.physicalDeviceInventory.*` | Low | — | PDI keys isolated in dedicated locale files | Non-blocking |
| Master Admin UI shell | FEUX / MAUX changes | `MasterPageHeader`, `MasterPageTabs`, `DetailDrawer` pattern | Master Admin UI/UX | PDI hub + dialog | Medium for PDI-F04 | MAUX → PDI UI | PDI-V2 align to `DetailDrawer` / sheet standards | Non-blocking |
| APDS physical execution | PR #2407 | APDS shadow identity | APDS | Cross-links only | Low | Read-only | — | Non-blocking |

## Active PRs scanned (sample)

Open PR list (2026-12-10): #2603, #2602, #2601, #2595, #2594, #2536, #2528, #2509, #2436, #2407, … — **none** titled Physical Device Inventory V2; **no branch collision** on `cursor/pdi-p0-full-discovery-audit-b41f`.

## Recommended PDI-V2 isolation

1. Dedicated workstream branch prefix `cursor/pdi-v2-*-b41f` after P1 target architecture Owner sign-off.
2. Touch boundaries in same PR: PDI authority + Master Admin UI/UX matrix row + i18n keys.
3. Do not merge hardware inventory with Connected Vehicles hub or VDC runtime screens.