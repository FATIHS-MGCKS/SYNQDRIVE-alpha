# Billing P3–P7 — Mandatory acceptance matrix reconciliation (A03)

| Field | Value |
|-------|-------|
| Matrix | `architecture/billing-saas/contracts/MANDATORY_ACCEPTANCE_MATRIX.md` (55 top-level RC/S/OWN/F/G/OD rows + 52 detailed caseIds = 107 rows) |
| Plan | `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` |
| Reviewed plan commit SHA | `c697629daacb040faaab49154f70ed86e821dae8` |
| Plan content SHA-256 | `a2bd0e7ef5361fc1b79add1b14d063ff10b53120eb6c42c05caa8e9ca0254464` (matches [`../BILLING_P3_P7_PLAN_ADMISSION_RECORD.md`](../BILLING_P3_P7_PLAN_ADMISSION_RECORD.md)) |
| Scope rule | Every row whose matrix `Phase` column includes P3, P4, P5, P6, P7, `release`, `every release`, `P2+`, or `P1R` (G07 feeds P7 planning) |
| In scope | 89 rows (44 top-level + 45 detailed) |
| Out of scope | 18 P2-only rows (listed at the end; P2 merged at `64b37875321c80af6bdd4f08f7491b64c741c1ba`) |
| Result | **89/89 mapped, 0 gaps** after the A03 mechanical appendix fixes listed below |

## Gate type legend

| gateType | Meaning (plan §15.1) |
|----------|----------------------|
| `dev-ci` | Executable PG/contract/HTTP/Playwright/Stripe TEST sandbox gate; `PASS` valid on verified PR/`main` HEAD |
| `release-checklist` | Owner-authorized rehearsal or deploy record only; in P3–P7 merge evidence the status is `CHECKLIST_PENDING`, never `PASS` |
| `p7-only` | Closes only in P7 (traceability, IAM-MFA full matrix, legacy removal, P1R disposable-PG leg) |

Combined values (for example `dev-ci + release-checklist`) mean the row has a development leg and a separate production/release leg. Only the development leg may be `PASS` before Owner release authorization.

## Top-level rows (RC / S / OWN / F / G)

| matrixRowId | matrixPhase | planSection | caseIds | gateType | status |
|-------------|-------------|-------------|---------|----------|--------|
| RC-1 | P6 | §9; §17 P6 (P6-PR1…PR3) | RC-1 | dev-ci | mapped |
| RC-2 | P2/P6 | §9; §17 P6 | RC-2 | dev-ci | mapped |
| RC-3 | P6 | §9; §17 P6 | RC-3 | dev-ci | mapped |
| RC-4 | P6 | §9; §17 P6 | RC-4, UI-DIRTY | dev-ci | mapped |
| RC-5 | P2/P6 | §9; §17 P6 | RC-5 | dev-ci | mapped |
| RC-6 | P2/P6 | §9; §17 P6 | RC-6 | dev-ci | mapped |
| RC-7 | P3/P6 | §6 (deferral note); §7; §17 P4 (P4-PR3); §17 P6 | RC-7 | dev-ci | mapped (P3 API leg deferred to P4-PR3 because HTTP DELETE is not registered in P3; documented per prior review B4(c)) |
| RC-10 | P2/P3 | §6; §17 P3 (P3-PR1) | RC-10 | dev-ci | mapped |
| RC-14 | P4 | §7; §17 P4 (P4-PR1) | RC-14 | dev-ci | mapped |
| RC-15 | P3 | §6; §7; §17 P3 (P3-PR2/PR4 SQL/service); §17 P4 (P4-PR3 API) | RC-15, REF-SUB…REF-COMMAND (10 named rows) | dev-ci | mapped |
| S-1 | P5 | §8; §17 P5 (P5-PR2/PR3) | S-1 | dev-ci | mapped |
| S-2 | P6 | §9; §17 P6 (P6-PR3) | S-2 | dev-ci | mapped |
| S-3 | P6 | §9; §17 P6 (P6-PR3) | S-3 | dev-ci | mapped |
| S-4 | P7 | §2.4; §10; §17 P7 (P7-PR2) | S-4, IAM-MFA | p7-only | mapped |
| S-5 | P5 | §8; §17 P5 | S-5 | dev-ci | mapped |
| S-6 | P4 | §7; §17 P4 (P4-PR2) | S-6 | dev-ci | mapped |
| S-7 | P2/P5 | §8; §17 P5 | S-7 | dev-ci | mapped |
| S-8 | P5 | §8; §17 P5 | S-8 | dev-ci | mapped |
| S-9 | P5 | §8 (incl. TEST key pre-flight); §17 P5 | S-9 | dev-ci | mapped |
| OWN-01 | P3 | §6; §7; §17 P3 (P3-PR4 SQL/service); §17 P4 (P4-PR3 API) | OWN-01 | dev-ci | mapped |
| OWN-02 | P3 | §6; §17 P3 (P3-PR1) | OWN-02, VERSION-NON-REUSE, COUNTER-NEW-BOOK | dev-ci | mapped |
| OWN-03 | P5 | §8; §17 P5 | OWN-03, STRIPE-BASE-PARITY | dev-ci | mapped |
| OWN-04 | P7 | §2.4; §7 (assign/schedule); §10; §17 P7 (P7-PR2) | OWN-04, IAM-MFA (+ per-PR delegate-denial specs P3-PR3, P4-PR3, P5-PR3, P4) | p7-only | mapped |
| OWN-06 | P5 | §8; §17 P5; §4 P6-PR3 | OWN-06 | dev-ci | mapped |
| OWN-07 | P5 | §8; §17 P5 | OWN-07, STRIPE-CONT | dev-ci | mapped |
| OWN-08 | P5 | §8; §17 P5 | OWN-08 | dev-ci | mapped |
| OWN-09 | P2/P5 | §8; §17 P5 | OWN-09 | dev-ci | mapped |
| OWN-11 | P2/P6 | §9; §17 P6 | OWN-11 | dev-ci | mapped |
| OWN-12 | P6 | §9; §17 P6 | OWN-12, I18N-9 | dev-ci | mapped |
| F03 | P2/P4 | §7; §17 P4 (P4-PR2) | F03, ROLLBACK-AUDIT-OUTBOX | dev-ci | mapped |
| F04 | P2/P3 | §6; §17 P3 (P3-PR2/PR3) | F04, HIST-TIER, HIST-PARENT, CONC-PUBLISH-DELETE, REF-OUTBOX-PARENT, REF-OUTBOX-DELIVERY, REF-COMMAND | dev-ci | mapped |
| F05 | P5 | §8; §17 P5 (P5-PR3) | F05, STRIPE-BASE-PARITY, STRIPE-NULL-ZERO, STRIPE-RICH-PARITY, STRIPE-UNSUPPORTED, STRIPE-PROVIDER-DRIFT | dev-ci | mapped |
| F06 | P5 | §8; §17 P5 | F06, STRIPE-CONT, STRIPE-DIRECT-SUB-REF, STRIPE-STALE-SCANNER | dev-ci | mapped |
| F07 | P2/P3 | §6; §9; §17 P3; §17 P6 | F07, WINDOW-BOUNDARIES, PR2543-7 | dev-ci | mapped |
| F08 | P5 | §8; §17 P5 | F08, STRIPE-ISO, WORKER-PROTOCOL | dev-ci | mapped |
| F09 | P2–P6 | §6; §17 P3; §18 (every phase PR + P7 hardening) | F09, VERSION-NON-REUSE | dev-ci | mapped |
| F10 | P7 | §10; §13; §17 P7 (P7-PR1/PR2) | F10, TRACEABILITY | p7-only | mapped |
| G01 | P2/release | §10; §15.1; §17 P7 (docs) | G01, CUTOVER-503 | release-checklist | mapped |
| G02 | P2/P3 | §6; §17 P3 (P3-PR3) | G02, WINDOW-CANCEL, WINDOW-CANCEL-MARKER, WINDOW-BOUNDARIES (P2 WINDOW-SINGLE-FUTURE / WINDOW-IMMEDIATE-WITH-FUTURE as regression) | dev-ci | mapped |
| G04 | P3/P4 | §6; §7; §17 P3/P4; §18 | G04, REF-SUB, REF-ITEM-V, REF-ITEM-T, REF-USAGE-V, REF-USAGE-T, REF-OVERRIDE, REF-MAPPING, REF-OUTBOX-PARENT, REF-OUTBOX-DELIVERY, REF-COMMAND, CONC-PUBLISH-DELETE, CONC-DELETE-REFERENCE (+ STRIPE-DIRECT-SUB-REF at P5) | dev-ci | mapped |
| G05 | P5 | §8; §17 P5 (P5-PR3) | G05, STRIPE-ISO, STRIPE-RICH-PARITY, STRIPE-UNSUPPORTED | dev-ci | mapped |
| G06 | P7 | §10; §17 P7 | G06, TRACEABILITY | p7-only | mapped |
| G07 | P1R | §2.2; §10; §17 P7 (P7-PR2) | G07, P1R-SCHEMA, P1R-CLASSIFICATION | p7-only + release-checklist | mapped (disposable-PG leg in P7; production read-only leg `CHECKLIST_PENDING` until `OD-P1R-REPLAY`) |
| G08 | P2–P6/release | §6; §8; §9; §17 P3/P5/P6/P7; §18 | G08, COUNTER-CUTOVER, COUNTER-NEW-BOOK, WORKER-PROTOCOL, LEGACY-REVISION, LEGACY-REMOVED-P7 | dev-ci + release-checklist | mapped |

## Detailed caseIds

| matrixRowId | matrixPhase | planSection | caseIds | gateType | status |
|-------------|-------------|-------------|---------|----------|--------|
| CUTOVER-503 | release | §10; §15.1; §17 P7 (docs) | CUTOVER-503 | release-checklist | mapped |
| CONC-PUBLISH-DELETE | P3 | §6; §17 P3 (P3-PR2/PR4) | CONC-PUBLISH-DELETE | dev-ci | mapped |
| CONC-DELETE-REFERENCE | P3/P4 | §6; §7; §17 P3 (SQL); §17 P4 (P4-PR3); §18 | CONC-DELETE-REFERENCE | dev-ci | mapped |
| ROLLBACK-DUPLICATE | P2/P3 | §6; §17 P3 (P3-PR1) | ROLLBACK-DUPLICATE | dev-ci | mapped |
| ROLLBACK-AUDIT-OUTBOX | P2/P4 | §7; §17 P4 (P4-PR2) | ROLLBACK-AUDIT-OUTBOX | dev-ci | mapped |
| VERSION-NON-REUSE | P3 | §6; §17 P3 (P3-PR1) | VERSION-NON-REUSE | dev-ci | mapped |
| COUNTER-CUTOVER | P3/release | §6; §15.1; §17 P3 (P3-PR1 disposable); §17 P7 (production leg); §18 | COUNTER-CUTOVER | dev-ci + release-checklist | mapped |
| COUNTER-NEW-BOOK | P3 | §6; §17 P3 (P3-PR1) | COUNTER-NEW-BOOK | dev-ci | mapped |
| REF-SUB | P3 | §17 P3 (P3-PR2); §18 | REF-SUB | dev-ci | mapped |
| REF-ITEM-V | P3 | §17 P3 (P3-PR2); §18 | REF-ITEM-V | dev-ci | mapped |
| REF-ITEM-T | P3 | §17 P3 (P3-PR2); §18 | REF-ITEM-T | dev-ci | mapped |
| REF-USAGE-V | P3 | §17 P3 (P3-PR2); §18 | REF-USAGE-V | dev-ci | mapped |
| REF-USAGE-T | P3 | §17 P3 (P3-PR2); §18 | REF-USAGE-T | dev-ci | mapped |
| REF-OVERRIDE | P3 | §17 P3 (P3-PR2); §18 | REF-OVERRIDE | dev-ci | mapped |
| REF-MAPPING | P3 | §17 P3 (P3-PR2); §18 | REF-MAPPING | dev-ci | mapped |
| REF-OUTBOX-PARENT | P3 | §6 (writers + backfill); §17 P3 (P3-PR2) | REF-OUTBOX-PARENT | dev-ci | mapped |
| REF-OUTBOX-DELIVERY | P3 | §6; §17 P3 (P3-PR2) | REF-OUTBOX-DELIVERY | dev-ci | mapped |
| REF-COMMAND | P3 | §6; §17 P3 (P3-PR2) | REF-COMMAND | dev-ci | mapped |
| HIST-TIER | P2/P3 | §6; §17 P3 (P3-PR2) | HIST-TIER | dev-ci | mapped |
| HIST-PARENT | P2/P3 | §6; §17 P3 (P3-PR2) | HIST-PARENT | dev-ci | mapped |
| WINDOW-CANCEL | P3 | §4 P3-PR3; §6; §17 P3 (P3-PR3) | WINDOW-CANCEL | dev-ci | mapped |
| WINDOW-CANCEL-MARKER | P3 | §4 P3-PR3; §6; §17 P3 (P3-PR3) | WINDOW-CANCEL-MARKER | dev-ci | mapped |
| WINDOW-BOUNDARIES | P2/P3 | §4 P3-PR3; §6; §17 P3 (P3-PR3) | WINDOW-BOUNDARIES | dev-ci | mapped |
| STRIPE-CONT | P5 | §17 P5 (P5-PR2/PR3) | STRIPE-CONT | dev-ci | mapped |
| STRIPE-DIRECT-SUB-REF | P5 | §17 P5 (P5-PR2/PR3); §18 | STRIPE-DIRECT-SUB-REF | dev-ci | mapped |
| STRIPE-STALE-SCANNER | P5 | §8 (P5 specifics); §17 P5 | STRIPE-STALE-SCANNER | dev-ci | mapped |
| STRIPE-ISO | P5 | §17 P5 (P5-PR2/PR3) | STRIPE-ISO | dev-ci | mapped |
| STRIPE-BASE-PARITY | P5 | §17 P5 (P5-PR2) | STRIPE-BASE-PARITY | dev-ci | mapped |
| STRIPE-NULL-ZERO | P5 | §17 P5 (P5-PR2) | STRIPE-NULL-ZERO | dev-ci | mapped |
| STRIPE-RICH-PARITY | P5 | §17 P5 (P5-PR2) | STRIPE-RICH-PARITY | dev-ci | mapped |
| STRIPE-UNSUPPORTED | P5 | §17 P5 (P5-PR2) | STRIPE-UNSUPPORTED | dev-ci | mapped |
| STRIPE-PROVIDER-DRIFT | P5 | §17 P5 (P5-PR2) | STRIPE-PROVIDER-DRIFT | dev-ci | mapped |
| WORKER-PROTOCOL | P2/P5/release | §8; §17 P5 (P5-PR3); §17 P7 (release leg); §18 | WORKER-PROTOCOL | dev-ci + release-checklist | mapped |
| LEGACY-REVISION | P2/P6 (gate: CI + release gate) | §9; §17 P6 (P6-PR4); §17 P7 (release leg); §18 | LEGACY-REVISION | dev-ci + release-checklist | mapped |
| LEGACY-REMOVED-P7 | P7 | §4 P7-PR1; §10; §17 P7 | LEGACY-REMOVED-P7 | p7-only | mapped |
| IAM-MFA | P7 | §2.4; §10; §17 P7 (P7-PR2) | IAM-MFA | p7-only | mapped |
| UI-A11Y | P6 | §9; §17 P6 (P6-PR4) | UI-A11Y | dev-ci | mapped |
| UI-VIEWPORTS | P6 | §4 P6-PR4; §9; §17 P6 (P6-PR4) — desktop Chromium, mobile Chromium, iPhone WebKit | UI-VIEWPORTS | dev-ci | mapped |
| UI-DIRTY | P6 | §9; §17 P6 (P6-PR4) | UI-DIRTY | dev-ci | mapped |
| I18N-9 | P6 | §9; §17 P6 (P6-PR4) | I18N-9 | dev-ci | mapped |
| P1R-SCHEMA | P1R | §2.2; §10; §17 P7 (P7-PR2) | P1R-SCHEMA | p7-only | mapped |
| P1R-CLASSIFICATION | P1R | §2.2; §10; §15.1; §17 P7 (P7-PR2) | P1R-CLASSIFICATION | p7-only + release-checklist | mapped |
| PR2543-7 | P2+ | §2.1; §6 (F07); §17 P7 ("preserved every phase") | PR2543-7 | dev-ci | mapped |
| TRACEABILITY | P7 | §10; §13; §17 P7 | TRACEABILITY | p7-only | mapped |
| EXACT-SHA | every release | §10; §15.1; §17 P7 | EXACT-SHA | release-checklist | mapped (P7 CI aggregate on the release-candidate SHA is development evidence; deploy-SHA identity is release evidence) |

## Rows that were gaps at candidate `5b837e4e` and were closed by A03 (doc-only)

At candidate `5b837e4eb21d4faee6acfd2f9dea859864718e18` (content SHA-256 `8cb7d80b…a5d445`), these rows were covered only by a range, a wildcard, an authority column, or prose in §17 rather than by an explicit caseId:

| Row | Defect at `5b837e4e` | A03 fix in §17 / §4 |
|-----|----------------------|----------------------|
| RC-1…RC-7 (P6) | Range `RC-1 … RC-7` in §17 P6 | Enumerated `RC-1, RC-2, RC-3, RC-4, RC-5, RC-6, RC-7` |
| G02 | `G02 rows (WINDOW-*)` wildcard | Named G02 + the three P3 WINDOW caseIds |
| OWN-01 (P3 SQL/service leg) | Only in §6 prose | Explicit P3-PR4 row |
| OWN-02 | Only via §6 authority column | Explicit P3-PR1 row |
| F03 | Only via §7 authority column | Added to P4-PR2 row |
| S-4, OWN-04 | Only via §10 IAM-MFA authority column | Explicit P7-PR2 row |
| F10 | Only via §10 `F10/G06 TRACEABILITY` | Added to P7 traceability row |
| G07 | Only via §10 authority column | Added to P7 P1R row with `CHECKLIST_PENDING` production leg |
| WORKER-PROTOCOL / LEGACY-REVISION / COUNTER-CUTOVER release legs | Only §18 "release rows" | Explicit P7 release-checklist row |
| UI-VIEWPORTS | §4 P6-PR4 still said desktop/tablet/mobile | §4 aligned to matrix wording (tablet optional) |
| WINDOW-CANCEL-MARKER / WINDOW-BOUNDARIES | §4 P3-PR3 `WINDOW-CANCEL*` | §4 enumerated |

The §13 summary table still uses shorthand (`COUNTER-*`, `REF-*`, `STRIPE-*`, `UI-*`, `RC-1…7`). It is now explicitly labeled non-binding, and §17 and §18 are authoritative. Coverage does not depend on §13.

## Out of scope — P2-only rows (18)

Merged in P2 (`64b37875…`). The plan preserves them as a regression baseline (plan §2.1: the 94-case disposable-PG gate must not regress) and does not re-plan them:

RC-8, RC-9, RC-11, RC-12, RC-13, OWN-05, OWN-10 (plan additionally asserts the OWN-10 behavior in P4-PR1), F01, F02, G03, OD-SCHED-01, LOCK-STALE-SNAPSHOT, LOCK-DEADLINE, CONC-PUBLISH-SAVE, ROLLBACK-SAVE, HIST-VERSION, WINDOW-SINGLE-FUTURE, WINDOW-IMMEDIATE-WITH-FUTURE.

P7 TRACEABILITY still emits a record for these rows (matrix: one record per row), citing P2 evidence.
