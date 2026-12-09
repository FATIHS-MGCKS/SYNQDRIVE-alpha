# High Mobility — frontend / Master Admin (P0)

## Surfaces

| Surface | Path | Role |
|---------|------|------|
| HM Data view | `frontend/src/master/components/HighMobilityDataView.tsx` | Fleet clearance status, streaming readiness, admin actions |
| HM Compatibility view | `frontend/src/master/components/HighMobilityCompatibilityView.tsx` | Brand/model compatibility matrix API wrapper |
| Routing | `frontend/src/master/App.tsx` | Master `?view=` entries for HM screens |
| API client | `frontend/src/lib/api.ts` | Typed admin HM endpoints |

Rental health HM-specific UI lives under `frontend/src/rental/components/health/` (consumer of backend health projections) — not re-audited line-by-line in P0; counted in `FILE_CENSUS.tsv`.

## Authorization and tenancy

HM admin APIs use platform admin guards (server-side). P0 did not execute live JWT matrix — classified **UNKNOWN** for MFA/step-up specifics; inherits **Users & Invites** / Master Admin patterns.

## Sandbox identification in UI

No dedicated persistent “sandbox mode” badge found in HM Master views from static read — operators rely on backend readiness + environment configuration. **GAP** HM-F-018.

## Internationalization

HM Master views predate full nine-locale migration in some labels; hardcoded-copy inventory may list strings (`frontend/src/i18n/hardcoded-copy-inventory.json` references). P0 flags **localization debt** HM-F-019 — not blocking P0 audit.

## Responsive / a11y

Uses shared Master Admin L0–L4 patterns; no P0 browser certification executed.