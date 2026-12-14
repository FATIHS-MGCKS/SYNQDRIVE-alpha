# SUB P1 — STI cross-workstream handoff

SUB owns commercial intent, lifecycle commands, MA/org commercial UX, dual-plane **analysis** (not Stripe wire protocol).

## Shared interfaces (10/10 audited)

| Group | SUB P1 notes for STI |
|-------|---------------------|
| G-01 Outbox | SUB validates event semantics; STI must accept idempotent Stripe sync on `SUBSCRIPTION_CHANGED` |
| G-02 IAM delegate | SUB verified route guards; STI admin Stripe routes share delegate |
| G-03 Entitlements read | Products producer; SUB documented conflict — STI not primary |
| G-04 API clients | Tenant invoice/PM/setup-intent endpoints need STI mirror health for OBS-009/010 |
| G-05 Contracts | Code conforms to admitted contracts at baseline SHA |
| G-06 Ledger | SUB appends row on merge (coordinator) |

## STI acceptance evidence required (future)

- Coupon/discount mirror when `stripeCouponId` populated (today SUB-F-016 gap on create).
- Webhook delayed/duplicate handling (SC-17/18).
- Invoice PDF/hosted URL availability.
- PM SetupIntent vs portal parity.

`STI_PARALLEL_WORKSTREAM_STATUS`: **RUNNING** (separate admission — SUB P1 does not open duplicate STI-P1)  
`CBE_P2_INTEGRATION_GATE_PRESERVED`: **YES** — joint integration audit follows independent SUB-P1 + STI-P1 merge  
`STI_CROSS_WORKSTREAM_HANDOFF_READY`: **YES**

`PRICEBOOK_PLAN_INTEGRITY`: **PRESERVED**  
`DASHBOARD_PLAN_INTEGRITY`: **PRESERVED**  
`KPI_AMENDMENT_PLAN_INTEGRITY`: **PRESERVED** (PENDING_EFFECTIVE)