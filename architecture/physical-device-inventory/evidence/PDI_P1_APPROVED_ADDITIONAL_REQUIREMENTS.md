# PDI-P1 — Approved requirements outside immutable P0 findings baseline

The sealed P0 register remains **16 findings** (unchanged). The following **additional** approved requirements are tracked for P2 implementation and certification.

| ID | Source | Summary | Phase |
|----|--------|---------|-------|
| PDI-P1-REQ-VPICKER-001 | PDI-SEC-GAP-003 | Server-side vehicle install typeahead with bounded results, plate default-deny, mutation revalidation | P2-UI-2 / P2-BE-1 |
| PDI-P1-REQ-PLATE-SERIALIZER-001 | PDI-SEC-GAP-001 | Central PDI response serializer omitting `licensePlate` unless IAM proves permission | P2-SEC-1 |
| PDI-P1-REQ-INTEL-STEPUP-001 | PDI-SEC-GAP-002 | Step-up on `admin/master-intelligence/pdi/*` per IAM-mapped action | P2-SEC-1 |

These are **OWNER_POLICY_APPROVED** with **IMPLEMENTATION_PENDING**.