# WBI P1 — Open parameters register (non-decision)

Implementation-tunable values **not** requiring new Owner Decision IDs unless Billing/Catalog or Legal disagree.

| ID | Parameter | Recommended default | Blocked by |
|----|-----------|---------------------|------------|
| WBI-PARAM-001 | Graph API version | `v21.0` minimum | Meta deprecation notices |
| WBI-PARAM-002 | Webhook raw payload retention | **Owner: MINIMIZATION** — duration **OPEN** (90d **not** approved default) | Compliance-approved schedule — [`../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) |
| WBI-PARAM-003 | Outbound reconcile sweep | 5 minutes | Ops load |
| WBI-PARAM-004 | Max outbound retry attempts | 8 (classified errors) | Provider rate limits |
| WBI-PARAM-005 | BullMQ job timeout | 120s per Graph call batch | Meta SLA |
| WBI-PARAM-006 | DLQ replay batch size | 50 | Operator UX |
| WBI-PARAM-007 | CC projection feature flag | `WBI_CC_PROJECTION_V1` default **off** | CC producer gate |
| WBI-PARAM-008 | Global credential fallback | **Owner: DISABLED** — no legacy fallback window | OD-WBI-001; binding register PARAM-008 |
| WBI-PARAM-009 | Automation default | `OFF` per org | OD-WBI-004 |
| WBI-PARAM-010 | i18n key prefix | `communication.whatsapp.*` | FEUX registry |