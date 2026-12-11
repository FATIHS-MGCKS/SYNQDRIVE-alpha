# ADR-P1-003 — Event fragments with generated PROGRESS_LEDGER view

**Status:** PROPOSED (P1)  
**Context:** MOI-OD-005, RC-1  
**Decision:** Workstreams append JSONL event fragments; generated ledger tail committed only by controller (Normal) or deterministic CI render (Legacy).  
**Consequences:** P5 implements render + validators; migration script one-time.