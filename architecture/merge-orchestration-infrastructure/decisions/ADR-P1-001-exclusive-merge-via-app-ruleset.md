# ADR-P1-001 — Exclusive merge via dedicated GitHub App + ruleset

**Status:** PROPOSED (P1)  
**Context:** MOI-OD-002, MOI-OD-009, RC-2  
**Decision:** Enforce merge exclusivity with ruleset-restricted **MOI GitHub App** as sole merger on `main` in Normal Mode; reject behavioral-only enforcement.  
**Consequences:** Owner must complete O-06/O-07; negative tests in P3. Native merge queue not used as primary.