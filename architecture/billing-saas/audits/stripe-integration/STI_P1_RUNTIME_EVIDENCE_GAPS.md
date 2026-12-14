# STI P1 — Runtime evidence gaps

| Gap | Required for |
|-----|----------------|
| Production deploy SHA vs repository | Production readiness |
| Live Stripe mapping verification (`STRIPE_ACCOUNT_ID`, UNVERIFIED flags) | Catalog sync certification |
| Test Mode write harness (Owner-authorized) | Coupon, PM, invoice E2E |
| Webhook delivery logs / replay | HF-002 closure |
| OBS-008 performance trace | Latency acceptance |
| F.S Mobility org read-only snapshot | Owner observation confirmation |

**PRODUCTION_BASELINE_VERIFIED:** NO  
**REAL_STRIPE_TEST_MODE_EVIDENCE_STATUS:** NOT_COLLECTED_IN_P1
