# PRS-U-P3-001 — implementation evidence

**Unit:** PRS-U-P3-001 — Prisma canonical prospect + research snapshot models  
**Owner decisions:** PRS-OD-001 (hybrid modernization foundation), PRS-OD-003 (hybrid data architecture)  
**Base:** `main` @ `c2c4c0440` (post activation merge)

## Scope delivered

- `backend/prisma/schema.prisma` — enums + relational research entities + `Prospect` CRM extensions (legacy columns preserved).
- Migration `20261222153000_prs_p3_u001_canonical_prospect_research_models/migration.sql` — additive M1 only.

## Models (summary)

| Model | Role |
|-------|------|
| `Prospect` | Platform-global CRM root; additive `lock_version`, export/durable external identity, assignment, admitted snapshot FK |
| `ProspectCompanyIdentity` | Normalized identity keys (1:1) |
| `ProspectLocation` | Addresses + geocode metadata (0..n) |
| `ProspectContact` | Research contacts (0..n) |
| `ProspectDigitalPresence` | Web/social/booking signals (1:1) |
| `ProspectFleetProfile` | Fleet + potential/compliance research fields (1:1) |
| `ProspectResearchSnapshot` | Versioned immutable research row (`row_payload` JSON) + admission metadata |
| `ProspectResearchSource` | Per-snapshot source URLs |

## Explicit non-goals (this unit)

- Legacy backfill (PRS-U-P3-002)
- REST/DTO changes (PRS-U-P3-003+)
- CSV/Mistral/conversion APIs

## Validation (local)

```bash
cd backend && npm run prisma:validate && npx prisma generate
bash architecture/scripts/validate-module-registry.sh
```