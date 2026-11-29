# Users & Invites — decision register (append-only)

## Owner policies (2026-11-25)

| ID | Status | Decision |
|----|--------|----------|
| **USR-OWN-01** | **OWNER_APPROVED** | Central governed Master Admin user management per [USR_P0_OWNER_ATTESTATION_2026-11-25.md](../evidence/USR_P0_OWNER_ATTESTATION_2026-11-25.md) — **implementation not claimed** |
| **USR-OWN-02** | **OWNER_APPROVED** | Effective access revocation on authz checks after commit; not JWT-expiry-only — binds **USR-P0-R-008** remediation |
| **USR-OWN-03** | **OWNER_APPROVED** | Privileged MFA for MASTER_ADMIN and MASTER_BILLING delegates; **production flag arm not authorized** — binds **USR-P0-F-005** |
| **USR-OWN-04** | **OWNER_APPROVED** | Durable privileged audit; no silent audit failure; revocation succeeds on audit failure — binds **USR-P0-R-002** remediation |

**Verbatim attestation:** see evidence file above.

## USR_P0 audit decisions

| ID | Status | Decision |
|----|--------|----------|
| USR-DEC-P0-001 | RECORDED | Bootstrap authority under `architecture/users-and-invites/` |
| USR-DEC-P0-002 | RECORDED | Canonical MA users surface = `?view=security-access` |
| USR-DEC-P0-003 | **SUPERSEDED** | Superseded by **USR-OWN-01** (`OWNER_APPROVED`) — central capability is **required**, not deferred |
| USR-DEC-P0-004 | RECORDED | Production IAM verification deferred — separate authorization (unchanged) |

## USR-P3B owner policies (2026-11-29)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B-OWN-01** | **OWNER_APPROVED** | `DIRECT_ASSIGNMENT_AND_INVITATION` — P3B.1 implementation authorized |
| **USR-P3B-OWN-02** | **OWNER_APPROVED** | Distinct global `INACTIVE` vs `SUSPENDED`; membership ops must not collapse the distinction |
| **USR-P3B-OWN-03** | **OWNER_APPROVED** | `ACTIVE_ORGANIZATIONS_ONLY` for assignment, invitation, membership reactivation |
| **USR-P3B-OWN-04** | **OWNER_APPROVED** | `MASTER_ADMIN_PROMOTION_DEFAULT_DENY` on central membership routes |

**Attestation:** owner message 2026-11-29 in operation `USR_P3B1_CENTRAL_MEMBERSHIP_IMPLEMENTATION` (no production activation).

**Implementation evidence:** [USR_P3B1_CENTRAL_MEMBERSHIP.md](../evidence/USR_P3B1_CENTRAL_MEMBERSHIP.md).

## USR-P3B.1 CI product gate (2026-11-29)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B-OWN-CI-01** | **OWNER_APPROVED** | Bind mandatory P3B.1 PostgreSQL product gate inside `usr-p3a3-postgres-gate.sh` (fail-closed); integrate trusted `main`; complete residual security/evidence repairs; **no workflow YAML**, **no merge/deploy/production** |

**Verbatim owner attestation (2026-11-29):**

> Ich genehmige USR-P3B-OWN-CI-01 ausdrücklich. Die verbindliche P3B.1 Product-Gate-Integration innerhalb von PR #2546, die Integration des aktuellen Main-Stands und die abschließende Behebung der konkret identifizierten Sicherheits- und Evidence-Restpunkte sind autorisiert. Keine Workflow-YAML-Änderung, kein Merge, kein Deployment, keine Produktionsaktivierung und keine Feature-Flag-Aktivierung. Erstelle den finalen Cursor-Prompt.

**Evidence:** [USR_P3B1_CENTRAL_MEMBERSHIP.md](../evidence/USR_P3B1_CENTRAL_MEMBERSHIP.md) § CI01–CI04.

Historical org/IAM decisions remain in `architecture/organizations/` and flat `architecture/IAM_*.md`.