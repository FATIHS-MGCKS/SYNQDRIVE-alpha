# Voice Assistant Platform — production evidence deferral register

| Area | Why unavailable | Repo verification possible? | Future method | Access needed | Risk | Phase | Blocks |
|------|-----------------|------------------------------|---------------|---------------|------|-------|--------|
| `production_voice_env` | VPS `.env` permission denied (`synqdrive-admin`) | Partial (code defaults only) | Read-only env **key names** via operator | Owner/DSRG operator | Unknown flag state on prod | P1 acceptance | P1 architecture **partial**; production admission **yes** |
| `production_voice_db_counts` | No DB grant in P0 | No | Read-only SQL counts | Tailscale DB or operator | Unknown live adoption | P1 acceptance | Production admission |
| `provider_live_inventory` | No provider API calls authorized | No | Read-only Twilio/EL list APIs | Provider creds + scope | Unknown resource drift | P1 acceptance | Production admission |
| `productive_pstn_e2e` | Live calls forbidden in P0 | No | Staging canary per runbook | Staging flags + E2E org | NO-GO persists | P2 cert | Production admission |
| `stripe_voice_sku_mapping` | Stripe mutation forbidden; mapping not traced | Partial (billing resolver code) | Stripe dashboard read + pricebook audit | Billing WS / Stripe read | Wrong SKU charges | P1 commercial | Paid launch |
| `master_admin_live_screenshots` | No safe prod operator session; local FE not rendered in P0 | Code review only | Playwright/staging Master Admin | Dev/staging env | UX gaps undetected visually | P1 UX | P1 control center only |

**Owner deferral acceptance:** Required for treating P0 as **sealed** while production areas remain UNVERIFIED — explicit **YES** requested for evidence gaps above (not product NO-GO waiver).