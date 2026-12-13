# VAI P2 — Test and certification matrix

**TEST_CERTIFICATION_MATRIX_COMPLETE=YES**

| Category | Target evidence | Phase |
|----------|-----------------|-------|
| Unit — entitlement | Jest guards | A-01 |
| Unit — protection budgets | Jest race cases | D-03,G-01 |
| Integration — webhooks | pipeline.spec, postgres | B-01,I |
| Integration — CC projection | postgres integration specs | E-04,I |
| MCP security | voice-mcp-gateway.security | F,G |
| Booking port | voice-mcp-tools.booking-port | F-02 |
| Voice security suite | `npm run test:voice:security` | A,G |
| Staging E2E matrix | voice-staging-e2e.matrix | I-04 |
| Playwright Master | voice-control-plane-flow | C-05 |
| Playwright org/CC | extend communication center tests | E |
| Analytics export | CSV contract + reporting snapshots | H-05 |
| i18n | `npm run i18n:check` | C,E |
| P2B.5 platform | mandatory per PR | all merges |
| Voice workflow | new path filter CI | A-05 |
| Stripe TEST | Billing harness | D-05 |
| PSTN productive | authorized canary only | J-03 |
| DEFERRAL-06 baseline | RO-VAI-05 staging pack | before C-01 entry |
| DEFERRAL-05 mapping | Billing-approved table | before D-05 admission |
| Production build/boot | existing P2B.5 jobs | each PR |

**Not claimed:** mocks = live provider; local = production (**NO_GO** until **J**).