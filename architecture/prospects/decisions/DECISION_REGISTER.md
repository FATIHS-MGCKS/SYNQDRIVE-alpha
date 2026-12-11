# PRS — decision register (P0)

All items **PENDING Owner review** — no Owner approval recorded in P0. **Do not start P1** until admission decisions are explicit.

| ID | Topic | Affected findings | Dependencies / modules | P0 recommendation | Status |
|----|-------|-------------------|------------------------|---------------------|--------|
| PRS-OD-001 | Frontend–backend integration | F-001, F-005, F-012, F-014, F-015 | Platform Admin KPI; `api.prospects` | **Wire API** with pagination + loading/error | PENDING |
| PRS-OD-002 | CSV template & import contract | F-002, F-003, F-008, F-013, F-020 | FIELD_MAPPING_MATRIX; fixtures (draft) | Owner approve **30-column draft** or revise; no finalize in P0 | PENDING |
| PRS-OD-003 | Field mapping / schema extension | F-007, F-009, F-016, F-017 | Prisma `Prospect`; historical 27 fields | Versioned research payload + explicit loss register | PENDING |
| PRS-OD-004 | AI enrichment disposition | F-004 | AI platform (none today) | **Option C** remove stub; optional B later | PENDING |
| PRS-OD-005 | Lifecycle status vocabulary | F-006 | `ProspectStatus` enum | Unified funnel enum workshop | PENDING |
| PRS-OD-006 | Detail navigation | F-010 | Master Admin UI/UX routing | Deep-link `prospectId` vs drawer-only | PENDING |
| PRS-OD-007 | Conversion workflow | F-011 | **Organizations & Tenancy**; Billing; Product catalog | Orchestrate via Organizations authority | PENDING |
| PRS-OD-008 | Data scope (global vs org) | F-001 (future scoping) | IAM; multi-tenant model | Confirm platform-global pre-customer | PENDING |
| PRS-OD-009 | GDPR lawful basis | SECURITY_COMPLIANCE; F-009 | Legal | Legal review before storage/outreach scale | PENDING |
| PRS-OD-010 | Contact eligibility | SECURITY_COMPLIANCE | Communication modules | Eligibility flag ≠ research record | PENDING |
| PRS-OD-011 | Retention & erasure | SECURITY_COMPLIANCE; F-013 | DELETE API today | TTL + erasure workflow | PENDING |
| PRS-OD-012 | P1 admission | All P1 blockers | PRS-OD-001–004 minimum | **HOLD** until Owner review | PENDING |

**Deferred verification (not decisions):** [DEFERRED_VERIFICATION_REGISTER.md](../evidence/DEFERRED_VERIFICATION_REGISTER.md) — PRS-DV-001 … PRS-DV-006.