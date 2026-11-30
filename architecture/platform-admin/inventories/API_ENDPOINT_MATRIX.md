# Platform Admin — API endpoint matrix (summary)

**Prefix:** `/api/v1/admin` · **Auth:** `MASTER_ADMIN` + MFA (mutations / sensitive reads per guard)

## Read routes (55) — operational subset

| Route | Service | Mutation |
|-------|---------|----------|
| `GET dashboard` | stats | no |
| `GET dashboard/operational` | operational DTO | no |
| `GET platform-health` | health aggregate | no |
| `GET ops/*` (16) | Platform Ops | no |
| `GET monitoring/*` (6) | monitoring | no |
| `GET connectivity/platform-summary` | connectivity | no |
| `GET stats/*` | stats | no |
| `GET battery-v2/*` (9) | battery admin | no |
| `GET vehicle-logbook*` | logbook | no |
| `GET vehicles/hardware-summary` | prisma aggregate | no |
| `GET admin/security/*` (14) | security governance | mixed |
| `GET admin/platform-integrations/*` (5) | integrations | no |

## Mutations (14)

| Route | Guard notes |
|-------|-------------|
| `POST changelogs` | MFA if enforced |
| `POST prune` | Step-up BREAK_GLASS; **always disabled** |
| `POST vehicles/hardware-backfill` | cross-tenant updateMany |
| `POST vehicle-logbook/:id/enable|disable` | |
| `POST vehicles/:id/battery-capability-refresh` | |
| `POST trips/backfill-enrichment` | |
| `POST admin/security/users*` | Step-up user management |
| `GET admin/security/users/:userId/memberships/:membershipId/role-access` | MFA (read) — P3B.2 |
| `POST admin/security/users/:userId/memberships/:membershipId/role` | Step-up user management — P3B.2 |
| `POST admin/security/.../revoke*` | Step-up sessions |
| `POST admin/security/.../mfa/reset` | Step-up |
| `POST admin/security/.../master-billing/grant|revoke` | MFA user mgmt |

Full machine list: inspect `platform-admin.controller.ts`, `security-governance.controller.ts`, `platform-integrations.controller.ts` @ `aa1e105`.