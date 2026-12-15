# POPS — Phase dependency DAG

See mermaid in [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md).

## Hard edges

| From | To | Reason |
|------|-----|--------|
| P3 | P4 | Contracts + IAM design before schema |
| P4 | P5, P6 | Persistence before ingestion/API |
| P5 | P6.2 | Health publisher before health API |
| P6 | P7, P8, P9 | APIs before UI/export |
| P6 | P11 | Read models before MAD adapters |
| P11.2 | P12.1 | Dual-read compare before migration drills |
| P12.1 | P12.2 | Drill sequence |
| P11.3, P11.4 | P12.2 | Bilateral evidence before cutover certification closeout |
| P11.3, P11.4, P12.2 | P11.5 | Retirement readiness then prod activation (flag-gated) |
| P7–P11.5, P12 | P13 | Terminal cert (legacy remains prod until P11.5 activation gate) |
| P13 | RELEASE | OD-19 gate |

## Soft / parallel

- P7.1 can start with mocked P6 contracts after P3.2
- P9 after P6.2 (health/metrics)
- P10 after P4 (retention schema)

## External blockers

| Gate | Blocks |
|------|--------|
| Billing bilateral acceptance (mandatory) | P11.5 production cutover, RELEASE |
| MAD bilateral acceptance | P11.5 production cutover, RELEASE |
| IAM enum Owner catalog merge | P6 production guard rollout |
| Grafana UID verification | P9.2 deeplinks |