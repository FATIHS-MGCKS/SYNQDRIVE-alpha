# POPS-P0A — Integration lifecycle & monitoring matrix

| Integration | Deployed (prod) | Config signal | Ops surfacing | Monitoring gap |
|-------------|-----------------|---------------|---------------|----------------|
| Stripe | Yes | Billing admin | Billing domain + incidents | Drift detail thin |
| DIMO | Yes | Token + polls + webhook panel | External domain, diagnostics | Poll incidents lack vehicles |
| High Mobility | Unknown | Plan NOT_ADMITTED | Not in 19-row contract | **Unmonitored in contract** |
| Smartcar | Unknown | Vehicle layer | Not ops row | Gap |
| Voice Assistant | Partial | Voice hub | Communication tab (DE) | Not ops signal row |
| WhatsApp | Partial | Integrations hub | Communication tab | Not ops signal row |
| Resend / Email | Partial | Platform email settings | Communication tab | Not ops signal row |
| Notifications | Generic | Readiness? | Service unknown state (F18) | Needs P0B probe |

**Distinction gaps (F22):** disabled vs unconfigured vs unmonitored not consistently labeled — often collapsed to `unknown` service state.

**Provider exclusivity:** Vehicle integration rules live in vehicle/DIMO authorities; ops monitoring must not double-count inactive vehicles (P0B telemetry false-positive audit).