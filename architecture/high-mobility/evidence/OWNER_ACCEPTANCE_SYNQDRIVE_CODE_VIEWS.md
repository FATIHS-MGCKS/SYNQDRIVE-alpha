# Owner acceptance — SynqDrive Code views (P0 docs-only)

| Field | Value |
|-------|-------|
| **Gap ID** | HM-GAP-CODE-VIEWS-001 |
| **Rule** | `.cursor/rules/Architectur-Updates.mdc` — update `ChangesView` / `ArchitekturView` after meaningful implementation |
| **P0 scope** | Documentation-only audit — **no** product code changes |
| **Status** | **OUTSTANDING_OWNER_ACCEPTANCE** for P0 PR |
| **Rationale** | Updating `frontend/src/master/components/ChangesView.tsx` (large generated/historical file) in the same PR would mix docs with product surface and trigger unrelated FE CI scope; tires authority precedent (`TIRE-GAP-CODE-VIEWS-NOT-UPDATED-001`) |

## Owner acceptance options (not decided in P0)

1. **Accept** docs-only P0 without Code view rows; require HM-P1 implementation PR to add Changes + Architektur entries.
2. **Require** follow-up docs-only PR with Code view rows before merge of #2580.

**P0 seal:** Does not approve HM-DEC-P1-*; does not self-certify Owner choice.