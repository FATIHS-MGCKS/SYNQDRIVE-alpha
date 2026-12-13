# WBI — Open commercial and parameter values (not approved)

| Field | Value |
|-------|-------|
| **Purpose** | Distinguish **approved policy** (14/14 Owner decisions) from **unresolved numeric/legal/technical values** |
| **Implementation** | **NOT AUTHORIZED** |

| Value | Responsible authority | Affected phase | Latest approval point |
|-------|----------------------|----------------|------------------------|
| Monthly add-on base price | Billing / Owner | WBI-P12 / RELEASE | Before commercial billing ON |
| Included outbound message allowance | Billing / Owner | WBI-P12 | Before meter emission |
| Unified additional message tariff (numeric) | Billing / Owner | WBI-P12 | Before customer charge |
| Included phone-number allowance | Billing / Owner | WBI-P12 | BILL-04 |
| Additional-number price | Billing / Owner | WBI-P12 | BILL-04 |
| Maximum phone-number allowance | Billing / Owner | WBI-P12 | BILL-04 |
| Entitlement grace-period **duration** | Legal/compliance + Owner | WBI-RELEASE | Before grace inbound policy ON |
| Raw webhook payload retention **days** | Legal/compliance + Owner | WBI-P13 / RELEASE | PARAM-002 production job |
| Canonical confirmed billable-event trigger schema | Billing (BILL-03) | WBI-P12 | Before Stripe-linked emission |
| Graph API version pin (live) | Engineering + Meta lifecycle | WBI-P6 | PARAM-001 quarterly |
| Calling commercial policy | Billing / Owner | WBI-P11 / RELEASE | Optional capability |
| Trial / sandbox commercial rules | Billing / Owner | WBI-RELEASE | External Meta test only until set |

**Coordinator rule:** Infrastructure phases WBI-P3–P11 may proceed **without** these values; **WBI-RELEASE** commercial billing activation and **PARAM-002** production purge jobs remain **HOLD** until resolved.