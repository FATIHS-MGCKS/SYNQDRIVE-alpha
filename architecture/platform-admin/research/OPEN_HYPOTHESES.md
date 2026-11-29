# Platform Admin — open hypotheses

| ID | Hypothesis | Validation needed |
|----|------------|-------------------|
| PAD-HYP-001 | Prometheus `synqdrive-backend` target set can serve as platform replica coverage authority without hard-coding N=2 | Production always 2 targets; document env-driven target discovery |
| PAD-HYP-002 | DIMO developer token `expiresAt` sufficient for token-health freshness but insufficient for vehicle connectivity freshness | Vehicle telemetry resolver reuse |