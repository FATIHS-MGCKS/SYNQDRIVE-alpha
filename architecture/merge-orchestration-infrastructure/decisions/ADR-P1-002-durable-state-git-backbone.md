# ADR-P1-002 — Git-backed durable queue and lease state

**Status:** PROPOSED (P1)  
**Context:** MOI-OD-012, F02, EUR 0  
**Decision:** Persist queue + controller lease under `architecture/merge-orchestration-infrastructure/state/` with revision-guarded writes; single-writer controller workflow.  
**Alternatives rejected:** External DB (cost); Issues-only queue (weak); Actions concurrency only (non-durable FIFO).  
**Consequences:** Push contention handling required; compaction in P3+.