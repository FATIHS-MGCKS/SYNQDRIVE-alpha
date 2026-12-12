# Billing P3–P7 — release readiness checklist (CHECKLIST_PENDING)

| Field | Value |
|-------|-------|
| Phase | P7 (P7-PR2 repository certification) |
| Repository state | **RELEASE_READY_AWAITING_OWNER_AUTHORIZATION** (development CI complete) |
| Release execution | **CHECKLIST_PENDING** — not `PASS`; no production deploy authorized |

## Release-class matrix rows (documentation only)

| Case | Owner authorization | Status |
|------|---------------------|--------|
| G01 | OD-RELEASE-AUTH + rehearsal | CHECKLIST_PENDING |
| CUTOVER-503 | OD-RELEASE-AUTH | CHECKLIST_PENDING |
| COUNTER-CUTOVER (production leg) | OD-RELEASE-AUTH | CHECKLIST_PENDING |
| WORKER-PROTOCOL (release leg) | OD-RELEASE-AUTH | CHECKLIST_PENDING |
| LEGACY-REVISION (release leg) | OD-RELEASE-AUTH | CHECKLIST_PENDING |
| EXACT-SHA (deploy identity) | OD-RELEASE-AUTH | CHECKLIST_PENDING |
| P1R-CLASSIFICATION (production read-only leg) | OD-P1R-REPLAY | CHECKLIST_PENDING |

## Explicit non-goals (P7-PR1)

- No production SSH/VPS mutation, migration, deploy, Stripe LIVE, or worker activation.
- `LEGACY-REMOVED-P7` development CI is implemented; release rehearsal rows remain pending.