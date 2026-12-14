# SUB P1 — Runtime evidence gaps

| Gap | Required future evidence |
|-----|--------------------------|
| F.S Mobility org commercial state trace | Owner-authorized read-only prod or designated test org |
| Tenant invoice open / PDF | Stripe test mirror + tenant session Playwright |
| OBS-008 performance | Measured cold load of BillingTab (HAR) |
| 100% discount E2E invoice | Scripted Master discount + billing period + Stripe invoice |
| Post-cancel Rental API access | HTTP tests with cancelled sub + ACTIVE org product |
| Production SHA parity | Deploy attestation separate from this audit |

`PRODUCTION_BASELINE_VERIFIED`: **NO** (for SUB P1)  
`RUNTIME_EVIDENCE_GAPS`: listed above — **20/20** E2E scenarios blocked for runtime proof.