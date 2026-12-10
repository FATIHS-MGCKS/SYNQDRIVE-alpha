# PRS — decision register (P0)

All items **PENDING Owner review** — no implementation in P0.

| ID | Topic | Options | P0 recommendation | Blocker for |
|----|-------|---------|-------------------|-------------|
| PRS-OD-001 | Frontend–backend integration strategy | A) Wire existing API B) Rebuild view C) Retire UI until backend ready | **A** — wire with contract fixes | P1 admission |
| PRS-OD-002 | CSV template & import contract | Approve [synthetic-template-headers.csv](../fixtures/synthetic-template-headers.csv) as v1 draft | Owner refine column list from 27-field research | P1 import |
| PRS-OD-003 | Field mapping / schema extension | Minimal 8-field vs full research model vs JSON blob | **Versioned research payload** + explicit loss register | P1 migrations |
| PRS-OD-004 | AI enrichment disposition | A retain B optional C remove D defer | **C** (see [AI_ENRICHMENT_AUDIT.md](../AI_ENRICHMENT_AUDIT.md)) | P1 UI |
| PRS-OD-005 | Lifecycle status vocabulary | Adopt UI 8-state vs DB 6-state vs new unified enum | Workshop to map acquisition funnel | P1 enums |
| PRS-OD-006 | Detail navigation | Drawer-only vs routable `?prospectId=` | Align with MA deep-link standards | P1 routing |
| PRS-OD-007 | Conversion workflow | Direct Prisma vs Organizations module orchestration | **Organizations authority** + billing/catalog hooks | P1 convert |
| PRS-OD-008 | Data scope | Platform-global prospects vs org-scoped | Confirm global pre-customer model | Schema |
| PRS-OD-009 | GDPR lawful basis | Research storage vs outreach | **Legal review required** | Outreach features |
| PRS-OD-010 | Contact eligibility | Separate flag from research record | **Do not auto-contact** | Marketing integration |
| PRS-OD-011 | Retention & erasure | TTL + delete API + audit | Define policy | Compliance |
| PRS-OD-012 | P1 admission | HOLD vs admit implementation phase | **HOLD** until OD-001–004 decided | P1 start |