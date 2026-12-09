# KNOWLEDGE_GRAPH — High Mobility Integration

Machine-readable graph: [`graph/nodes.yaml`](graph/nodes.yaml), [`graph/edges.yaml`](graph/edges.yaml), [`graph/invariants.yaml`](graph/invariants.yaml).

## Node index (summary)

| ID | Type | Title |
|----|------|-------|
| HM-MOD-CORE | domain | High Mobility Core adapter module |
| HM-CFG-DUAL-APP | config | Dual app container configuration |
| HM-ING-MQTT-V2 | pipeline | MQTT V2 ingestion |
| HM-ING-WEBHOOK | api | Signed webhooks |
| HM-REG-CONVERGENCE | orchestrator | Registration convergence port |
| HM-RT-TELEMETRY-STUB | pipeline | Telemetry routing stubs (Phase 2) |
| HM-GAP-SANDBOX | gap | Sandbox isolation not certified |
| HM-GAP-PROVIDER-DOCS | gap | Public docs pin incomplete |
| HM-F-001 | gap | Default live ENV finding |

Validate: `bash architecture/high-mobility/scripts/validate-graph.sh`.