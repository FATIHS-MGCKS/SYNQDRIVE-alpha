# POPS-P0B — Nine-locale localization audit

**I18N:** All **9 locales inventoried**; **hub not compliant** with platform i18n policy.

Locales: `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`.

## Verdict

**CONFIRMED_DEFECT** — hardcoded DE/EN on Platform & Operations hub (severity, section titles, processing tab copy, mixed-language incident strings).

## Inspected surfaces

- Ops overview, incidents drawer, health tabs, runbook labels, relative time formatting.
- Backend-generated incident titles/descriptions (some English constants in composers).

## Contrast

Some telemetry/DIMO panels follow localized patterns (P0A noted) — **inconsistent ownership**.

## Evidence

- `p0a/15_NINE_LOCALE_I18N_INVENTORY.md`
- Frontend grep pass (sub-agent); **no** `npm run i18n:check` full-suite gate claimed as P0B certification.

## P0B restriction

No translation implementation in this phase.

## P1 candidate

POPS hub migration to `frontend/src/i18n/*` keys with 9-locale coverage gate.