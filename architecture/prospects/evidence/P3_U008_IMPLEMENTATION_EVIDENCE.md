# PRS-U-P3-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P3-008 |
| Branch | `cursor/prs-p3-u008-contacts-locations-subresources-539b` |
| Base | `5de54891f3260ff58be4dead0759cda49256eb25` |
| Status | **MERGED** on `main` @ `fcf825970b45dd4cd51bf41bd7ac5866f52786d4` (2026-12-24 Europe/Berlin); certified PR HEAD `4a560b3f6d41839bb49fabba313f9af2a05d89d0` |
| PR | [#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909) |
| Owner OD | PRS-OD-006 (hybrid detail consumes shared API), PRS-OD-008 (platform-global) |

## Merge attestation (independent review)

Final independent architecture/security review **PASS** (Grok 4.7, reviewer `bc-1e32e256`, exact HEAD `4a560b3f6`) — Project Prospects Center Agent Store: [`docs/prs-u008-final-independent-review-grok47.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u008-final-independent-review-grok47.md). Not copied into repo; coordinator-owned attestation artifact.

## Scope delivered

| Method | Route | Permission | MFA |
|--------|-------|------------|-----|
| GET | `/api/v1/admin/prospects/:id/contacts` | `MASTER_PROSPECTS_READ` | — |
| POST | `…/contacts` | `MASTER_PROSPECTS_WRITE` | `MASTER_PLATFORM_SETTINGS` |
| PATCH | `…/contacts/:contactId` | `MASTER_PROSPECTS_WRITE` | same |
| DELETE | `…/contacts/:contactId` | `MASTER_PROSPECTS_WRITE` | same |
| GET | `…/locations` | `MASTER_PROSPECTS_READ` | — |
| POST | `…/locations` | `MASTER_PROSPECTS_WRITE` | same |
| PATCH | `…/locations/:locationId` | `MASTER_PROSPECTS_WRITE` | same |
| DELETE | `…/locations/:locationId` | `MASTER_PROSPECTS_WRITE` | same |

- Persistence: `ProspectContact` / `ProspectLocation` via `ProspectsService` (active prospect guard `archivedAt: null`).
- Replaced legacy flat `GET :id/contacts` stub (root `contactName` / `email` / `phone`).
- Primary flag: transactional demotion of other primary rows on create/update when `isPrimary: true`.
- Contact normalization: `emailNormalized` / `phoneNormalized` on write.
- Location `country`: ISO-3166 alpha-2 when valid.
- Catalog audit: `entityId` = **prospect** (activity timeline parity); `metadata.subResourceId` = contact/location id; `resource` = `prospect_contact` | `prospect_location`.
- Child DELETE is hard-delete (no `archivedAt` on child models); archived prospect blocks sub-resource reads/writes.

## Preserved (prior units)

- P3-004-F2 soft-archive on prospect root.
- P3-005 `MasterProspectsPermissionGuard` mapping.
- P3-006 per-route MA MFA on mutations.
- P3-007 activity timeline + `ActivityLogService` DI.

## Validation (local)

```bash
cd backend && npx jest src/modules/prospects/prospects-subresources.service.spec.ts \
  src/modules/prospects/prospects-subresources.http-security.spec.ts \
  src/modules/prospects/prospects-mfa-catalog.metadata.spec.ts \
  --runInBand --no-coverage
```

## Independent review (implementation PR)

**Not self-attested in implementation PR** — distinct Grok 4.7 review recorded in Project store (see § Merge attestation).

## i18n

No user-facing product copy (backend-only unit).