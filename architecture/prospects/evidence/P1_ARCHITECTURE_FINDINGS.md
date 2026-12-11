# PRS P1 — architecture review findings (append-only)

P0 baseline unchanged. New P1 seal observations only.

| ID | Class | Summary | Disposition |
|----|-------|---------|-------------|
| PRS-AF-001 | ARCHITECTURE_GAP | P1.0 CSV contract insufficient for historical source-value semantics | **ADDRESSED** in seal — CSV v1.1 + 46 columns |
| PRS-AF-002 | ARCHITECTURE_GAP | Lead score proposed weights summed to 110 | **ADDRESSED** — v1.1.0 bounded model |
| PRS-AF-003 | DEPENDENCY | CAPABILITY-C autonomous new prospect discovery | **SUPERSEDED_BY_EXPLICIT_OWNER_SCOPE_CHANGE** (PRS-OP-003 Option B, 2026-12-11) — **not implemented**; historical blocker retained |
| PRS-AF-005 | DEPENDENCY | CAPABILITY-D intensive existing-prospect web research | **OPEN** — runtime extension + PRS-OP-002 verification; native Mistral `web_search` path documented |
| PRS-AF-004 | DEPENDENCY | Organizations deterministic duplicate API | **OPEN** — P2 coordination |