# High Mobility Integration — module authority (bootstrap)

| Field | Value |
|-------|-------|
| **Module** | High Mobility Integration |
| **Slug** | `high-mobility` |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` (P0 audit 2026-12-09) |
| **Authority-native status** | Bootstrap P0 — **not** `AUTHORITY_ACTIVE` |
| **Domain** | **Core** — OEM/cloud telematics provider adapter |
| **Runtime** | NestJS module + workers (MQTT consumers, health polling) + Master Admin UI |

## Purpose

Ingest High Mobility fleet clearance, health and full telemetry (REST + MQTT V2 + webhooks), support HM-only and DIMO+HM registration paths, and expose Master Admin operations surfaces.

## Explicit non-scope

- Rental booking/billing business rules (Rental domain)
- DIMO trip segment canonicalization (Trip Detection / DIMO authorities)
- Production deploy or live provider certification (P0)

## Mandatory entry documents

- [AUDIT_MANIFEST.md](AUDIT_MANIFEST.md)
- [CURRENT_STATE.md](CURRENT_STATE.md)
- [AGENT_CONTRACT.md](AGENT_CONTRACT.md)
- [KNOWLEDGE_GRAPH.md](KNOWLEDGE_GRAPH.md)
- [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md)
- [evidence/EVIDENCE_INDEX.md](evidence/EVIDENCE_INDEX.md)
- [plans/P0_FINDINGS.md](plans/P0_FINDINGS.md)

## Validation

```bash
bash architecture/high-mobility/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
```

## Neighboring authorities

Vehicle Onboarding, Billing, Vehicle Device Connectivity, DIMO Integration, Rental Health, Platform Admin, Master Admin UI/UX, Organizations (offboarding).

## Supporting (non-authoritative) memos

- `architecture/vehicle-device-connectivity/providers/high-mobility/REPOSITORY_AUDIT.md`
- `architecture/vehicle-onboarding/evidence/` (V2B PR2–PR9A)