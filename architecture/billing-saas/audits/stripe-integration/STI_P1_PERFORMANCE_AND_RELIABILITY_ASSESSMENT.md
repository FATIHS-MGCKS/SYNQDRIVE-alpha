# STI P1 — Performance and reliability assessment

**Verdict:** **INFERRED_RISK** (no load test in P1).

| Risk | Evidence |
|------|----------|
| Reconciliation scan cost | Per-sub sleep ~150ms in reconciliation service (STI-F027) |
| N+1 Stripe calls | Orchestrator/recon paths may issue serial API calls — not profiled |
| Webhook retries | 500 on livemode mismatch increases provider retries |
| Circuit breakers | No dedicated breaker around Stripe client in reviewed code |
| Observability | Metrics/alerts for DLQ and UNRESOLVED_MAPPING — partial |
