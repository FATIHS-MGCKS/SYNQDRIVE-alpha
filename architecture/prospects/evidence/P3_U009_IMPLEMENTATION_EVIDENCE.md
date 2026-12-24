# PRS-U-P3-009 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P3-009 |
| Branch | `cursor/prs-p3-u009-research-snapshot-storage-539b` |
| Base | `main` @ `fcf825970b45dd4cd51bf41bd7ac5866f52786d4` (#2909 merge) |
| Owner OD | PRS-OD-002 (research vs CRM ownership), PRS-OD-003 (hybrid snapshot + projections) |
| Status | **MERGED** on `main` @ `7068e8c74d7e42ea41b00df54d008c629cc1863e` (2026-12-24 Europe/Berlin); certified PR HEAD `f041a0328d09ff63592e194373295d056f8bd109` |
| PR | [#2913](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2913) |

## Merge attestation (independent review)

Final independent architecture/security review **PASS** (Grok 4.7, reviewer `bc-dc8b8c21`, exact HEAD `f041a0328`) — Project Prospects Center Agent Store: [`docs/prs-u009-final-independent-review-grok47.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u009-final-independent-review-grok47.md). Not copied into repo; coordinator-owned attestation artifact.

## Scope delivered

Versioned `ProspectResearchSnapshot` **storage** API (append + lifecycle; not full CSV import pipeline — P4).

| Method | Route | Permission | MFA |
|--------|-------|------------|-----|
| GET | `/api/v1/admin/prospects/:id/research-snapshots` | `MASTER_PROSPECTS_READ` | — |
| GET | `…/research-snapshots/:snapshotId` | `MASTER_PROSPECTS_READ` | — |
| POST | `…/research-snapshots` | `MASTER_PROSPECTS_WRITE` | `MASTER_PLATFORM_SETTINGS` |
| POST | `…/research-snapshots/:snapshotId/admit` | `MASTER_PROSPECTS_WRITE` | same |
| POST | `…/research-snapshots/:snapshotId/reject` | `MASTER_PROSPECTS_WRITE` | same |

### Read/write rules

- **Active prospect guard** (`archivedAt: null`) on all paths (parity with contacts/locations).
- **Append-only** snapshots: monotonic `sequenceNumber` per prospect; `rowPayload` immutable after create (no PATCH).
- **CRM_FIELD_PROTECTED**: `ProspectResearchRowPayloadGuardPipe` rejects CRM-operational keys inside `rowPayload` (same policy set as import).
- **Lifecycle** (`ProspectResearchSnapshotStatus`): create → `PENDING`; admit → `ADMITTED` + prior `ADMITTED` → `SUPERSEDED` + `prospect.currentAdmittedSnapshotId`; reject → `REJECTED` from `PENDING` only.
- **Provenance**: `contentSha256` of canonical JSON payload; optional `ProspectResearchSource` children on create.
- **Catalog audit**: `entityId` = prospect; `resource` = `prospect_research_snapshot`; admit/reject metadata includes `snapshotAction`.

### Preserved (prior units)

- P3-004-F2 archive semantics; P3-007 activity; P3-008 contacts/locations sub-resources unchanged.

## Validation (local)

```bash
cd backend && npx jest \
  src/modules/prospects/prospects-research-snapshots.service.spec.ts \
  src/modules/prospects/prospects-research-snapshots.http-security.spec.ts \
  src/modules/prospects/dto/prospect.dto.validation.spec.ts \
  src/modules/prospects/prospects-mfa-catalog.metadata.spec.ts \
  --runInBand --no-coverage
bash architecture/scripts/validate-module-registry.sh
```

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (not self-attested).

## i18n

No user-facing product copy (backend-only unit).

## Folded reconciliation (#2909 post-merge)

Same PR includes U008 ledger freeze + `PRS-P3-U008-MERGED` row, U008 evidence merge attestation pointer, MOI `PRS-P3-U008-MERGED` milestone event.