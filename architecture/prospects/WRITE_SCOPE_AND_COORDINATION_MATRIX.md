# PRS — write scope and coordination matrix

| Path / resource | Owner workstream | PRS access | Coordination |
|-----------------|------------------|------------|--------------|
| `backend/src/modules/prospects/**` | PRS | **WRITE** | — |
| `backend/prisma/schema.prisma` (`Prospect*`, research tables) | PRS | **WRITE** | Serialize with Billing/HM migrations |
| `backend/src/modules/organizations/**` | Organizations | **READ**; consumer PRs | PRS-AF-004 producer PR |
| `backend/src/modules/ai/llm/**` | AI platform | **READ_ONLY** | No fork gateway |
| `backend/src/workers/**` (new prospects queues) | PRS | **WRITE** | Queue name registration |
| `frontend/src/master/components/ProspectsView.tsx` | PRS FE | **WRITE** | FEUX MA patterns |
| `frontend/src/lib/api.ts` (`api.prospects`) | PRS FE | **EXTEND** | Types with backend DTOs |
| `frontend/src/i18n/**` | Platform i18n | **WRITE** (keys) | 9 locales mandatory |
| `architecture/prospects/**` | PRS authority | **WRITE** | Same-PR updates |
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` | Platform | **APPEND** | PRS rows only |
| `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md` | Registry | **UPDATE** only if registry facts change | Validate script |
| Master Dashboard KPI code | Platform-admin | **READ_ONLY** | U-P5 must not break count |
| EMI outbound dispatch | EMI | **NO WRITE** | PRS manual compliance only |

## Concurrent workstream classification (2026-12-12 `main`)

| Workstream | Relationship |
|------------|--------------|
| Master Dashboard P3 | **PARALLEL** — no prospect schema |
| Billing P7 | **PARALLEL** — conversion reads billing ports in P7 |
| HM P2-B | **PARALLEL** |
| MOI P1R Lite | **READ_ONLY** — Coordinator protocol; no runtime |
| EMI P1/P2 | **PARALLEL** — no shared outbound |
| Organizations | **COORDINATION_REQUIRED** — duplicate API |
| Users & Invites | **COORDINATION_REQUIRED** at P7 |

## Migration ordering rule

1. IAM permission PR (if new slugs) may precede or ship with P3-S5.  
2. PRS additive migrations must not break dashboard `prospect.count()`.  
3. No destructive column drop until P8 migration integrity tests pass.