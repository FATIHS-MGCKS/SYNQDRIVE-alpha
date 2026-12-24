# PRS-U-P3-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P3-008 |
| Branch | `cursor/prs-p3-u008-contacts-locations-subresources-539b` |
| Base | `5de54891f3260ff58be4dead0759cda49256eb25` |
| Owner OD | PRS-OD-006 (hybrid detail consumes shared API), PRS-OD-008 (platform-global) |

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

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate.

## i18n

No user-facing product copy (backend-only unit).