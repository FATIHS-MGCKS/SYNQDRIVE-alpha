# POPS-P0A — Nine-locale localization discovery

**Canonical architecture:** `frontend/src/i18n/*` (9 locales: de, en, pl, fr, cs, nl, es, tr, it).

## Platform Ops hub coverage

| Area | Localized? | Mechanism |
|------|------------|-----------|
| Sidebar label `master.nav.platformOps` | **Yes** | `master-dashboard-p2c1-keys.*.ts` |
| Hub title, sections, overview copy | **No** | Hardcoded German + English enums |
| Incident drawer | **No** | "Impact", "Timeline", severity English |
| Processing/infrastructure labels | **Mixed EN** | Queues, Failed, CPU, Disk |
| `master.platformOps.diS4.*` | **Yes** | Satellite locale files |
| `master.platformOps.dimoWebhooks.*` | **Yes** | `dimo-webhook-health.{locale}.ts` |
| `master.platformOps.tools.*` | **Yes** | Dashboard packs |
| Communication health panel | **DE only** | `COMMUNICATION_HEALTH_STATE_LABEL_DE` |
| Backend error messages in hooks | **DE strings** | `usePlatformOps` catch messages |

## Backend-generated incident text

Incident `summary` / `impact` from **English** projection strings in `platform-operational-dashboard-projection.ts` and monitoring alert builders — **frontend does not translate** today (F01).

## Recommended ownership (discovery — not decision)

- **Semantic message keys** for projection-backed incidents vs raw English.
- **Frontend-owned** chrome for all tabs (9 locales) before further ops features.

## Inventory reference

`frontend/src/i18n/hardcoded-copy-inventory.json` includes platform-ops paths (phase P2.3).

## P0B

- Run `npm run i18n:check` baseline.
- Per-locale screenshot pass for ops hub after language switch (scenario 29).