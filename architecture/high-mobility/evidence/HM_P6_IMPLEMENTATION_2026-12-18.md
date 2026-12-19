# HM-P6 implementation (Master Admin Vehicles hub + central registration)

| Field | Value |
|-------|-------|
| **Prerequisite** | HM-P6 scope [#2819](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2819); independent reviews `cursor/hm-p6-independent-reviews-29cb` |
| **Branch** | `cursor/hm-p6-implementation-29cb` |
| **Normative** | [`HM_P6_SCOPE_2026-12-18.md`](HM_P6_SCOPE_2026-12-18.md); NC-09; HM-OWN-28/29; UI-01–04 |
| **Status** | **MERGED** — [#2821](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2821) `1cc80c343`; cert `33ffb21cb` |

## Delivered (repository)

| Surface | Change |
|---------|--------|
| Hub IA | `ConnectedVehiclesHub` tabs Overview · DIMO · High Mobility · Smartcar (reserved); legacy `vehicles` / `import` sections preserved for deep links |
| Registration | Overview-only primary CTA + header `ConnectedVehicleAddMenu` → `VehicleRegistrationModal`; import wizard via advanced link only |
| DIMO subview | `ConnectedVehiclesDimoSubview` — operational list with `cvProvider=dimo` preset |
| HM subview | `ConnectedVehiclesHmSubview` — fleet / compatibility / stream diagnostics; redacted technical env (F-018); embedded `HighMobilityDataView` single-app mode |
| Smartcar | `ConnectedVehiclesSmartcarSubview` honest disabled state |
| Legacy HM route | `?view=high-mobility` → vehicles hub + `cvSection=highMobility` (F-017); `App.tsx` reuses hub |
| i18n | `master.cv.hub.*` P6 keys — nine locales via `master.cv.hub.p6.i18n.ts` |
| Tests | `connected-vehicles-hub-p6-sections.test.tsx`, `master-nav-url` redirect, `hm-technical-environment.presentation.test.ts` |

## Explicit non-effects

- No Smartcar credentials or registration path
- No backend vehicle-create bypass; HM admin writes unchanged
- No Trip FSM / intelligence wiring
- No production deploy

## Proof commands

```bash
cd frontend && npm run test -- --run src/master/connected-vehicles/connected-vehicles-hub-p6-sections.test.tsx
cd frontend && npm run i18n:check
bash architecture/high-mobility/scripts/validate-graph.sh
```