# Master Dashboard V2 — versioned contracts (1.0.0)

| Artifact | Version | PR introducing |
|----------|---------|----------------|
| Read model envelope | `sections/envelope.schema.json` | P3-PR1 |
| Executive section | `sections/executive.schema.json` | P4-PR1 |
| Financial section | `sections/financial.schema.json` | P5-PR2 |
| Action center section | `sections/action-center.schema.json` | P6-PR1 |
| Historical fact record (storage contract) | `historical/historical-fact-record.v1.schema.json` | P7-PR1 |
| Historical aggregate value | `historical/historical-aggregate-value.v1.schema.json` | P7-PR2 |
| Historical series | `sections/historical-series.schema.json` | P7-PR5 |
| Billing KPI port (markdown normative) | `billing-dashboard-kpi-port.v1.md` | P5-PR1 |

**CI:** `npm run test -- master-dashboard-v2-contract` (added P3-PR1) validates JSON Schema examples against fixtures.

Breaking changes require minor/major bump + ADR row in Platform Admin change ledger.