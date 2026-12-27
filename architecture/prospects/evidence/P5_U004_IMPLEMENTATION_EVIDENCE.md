# PRS-U-P5-004 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-004 |
| Branch | `cursor/prs-u-p5-004-remove-mock-import-ai-dc05` |
| Base (dispatch) | `main` @ `e87fbd0fcacd145427cf4d08906e82154e36c7ab` (#2943 merge) |
| Owner OD | PRS-OD-001 |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | T0 — `ProspectsView.tsx`; T1 — prospects + MA product authorities |

## Scope delivered

| Item | Detail |
|------|--------|
| Mock CSV import | Removed fictitious `prospects_batch_13.csv` flow, mapping preview, demo row seeding, and import modal |
| AI enrich stub | Removed `handleAiEnrich` `setTimeout` and misleading success toasts |
| Honest CTAs | Header **Import CSV** / **AI enrich** disabled with localized `title` / `aria-label` (U-P5-005 import UI deferred) |
| Preserved | List/pagination (U-P5-001), detail deep link (U-P5-002), Quick View drawer API (U-P5-003) |
| Folded reconciliation (#2943 post-merge) | Local ledger `PRS-P5-U003-MERGED` + `PRS-P5-U004` IN_PROGRESS; U003 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| PRS-F-004 | **Partial remediation** — UI stub removed (Option C transitional); backend pipeline still absent |
| PRS-F-006 / PRS-F-007 | Unchanged in manual-add modal / filter labels — enum drift remains (U-P5-006 / import UI) |

## Out of scope

Real file picker / import preview (U-P5-005), map coordinates (U-P5-007), backend import/AI jobs, production deploy, Playwright (U-P5-009), `hardcoded-copy-inventory.json` refresh commit.

## Validation (local)

```bash
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/frontend-ui-ux/scripts/validate-graph.sh
```

Reconcile admission: [`45f76bf3-bd4f-4389-826f-68a202bbf4ee.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/45f76bf3-bd4f-4389-826f-68a202bbf4ee.json) (`ledger_base_sha` = `e87fbd0fcacd145427cf4d08906e82154e36c7ab`, `target_pull_request` = #2944).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

Translation keys added under `master.prospects.actions.*`; all nine official locales (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`). Bulk copy sweep deferred to U-P5-006.