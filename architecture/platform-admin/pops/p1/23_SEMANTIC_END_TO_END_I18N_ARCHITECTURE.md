# POPS-P1 — Semantic end-to-end i18n architecture

**Owner binding:** I18N-01 (C)  
**Canonical runtime:** `frontend/src/i18n/*` only (nine locales: `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`).

## End-to-end principle

User-visible strings originate as **semantic message references** at persistence or API boundary; resolution happens at UI (and optional BFF) with locale from platform LanguageContext.

## Layers

| Layer | Format |
|-------|--------|
| Incident title/summary | `SemanticMessageRef` in DB |
| Event payloads | refs + structured params |
| Health reasons | refs per dimension |
| Runbooks | `titleRef` + localized content variants or single locale with translation keys per paragraph (P2 choice — default keys) |
| Diagnostics | `11_` contract |

## Backend catalog

Mirror message ids in Nest i18n catalog or JSON registry versioned with API — prevents German-only projection strings (F01, P0B-AF11).

## Prohibited patterns

- Hardcoded DE/EN in composers (`platform-operational-dashboard-projection.ts` class)
- Raw `severity` / `lifecycleStatus` enums in UI (P0B-AF14)
- English dictionary spread into other locales to fake completeness

## Validation

`cd frontend && npm run i18n:check` in CI gate for new keys.

## Date/time

Locale-aware relative + absolute (`10_`) — remove `formatRelativeDe` as sole formatter (F08).

## Legal/runbook

Legally reviewed text flagged separately per i18n governance — not machine-translated liability.