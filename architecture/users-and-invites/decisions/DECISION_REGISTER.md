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

## USR-P3B.2 CI product gate (2026-11-30)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B-OWN-CI-02** | **OWNER_APPROVED** | Bind mandatory P3B.2 PostgreSQL product gate inside existing `usr-p3a3-postgres-gate.sh` three-segment combined attestation (P3A + P3B.1 + P3B.2); complete S01–S05 residuals on PR #2549; preserve **204** P3A+P3B.1 floor; **no workflow YAML**, **no merge/deploy/production** |

**Verbatim owner attestation (2026-11-30):**

> Ich genehmige USR-P3B-OWN-CI-02 ausdrücklich. Die verpflichtende P3B.2 Product-Gate-Integration innerhalb von PR #2549 sowie die abschließende Behebung der identifizierten Sicherheits- und Evidence-Restpunkte S01–S05 sind autorisiert. Die bestehende 204-Test-Baseline muss erhalten bleiben. Keine neue Berechtigungs-Policy, keine Workflow-YAML-Änderung, kein Merge, kein Deployment, keine Produktionsaktivierung und keine Feature-Flag-Aktivierung. Erstelle den gebündelten finalen Cursor-Prompt.

**Evidence:** [USR_P3B2_CENTRAL_ROLES_AND_PERMISSIONS.md](../evidence/USR_P3B2_CENTRAL_ROLES_AND_PERMISSIONS.md).

## USR-P3B.3 CI product gate (2026-11-30)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B3-CI-01** | **OWNER_APPROVED** | Bind mandatory P3B.3 PostgreSQL product gate as fourth segment inside `usr-p3a3-postgres-gate.sh` combined attestation (P3A + P3B.1 + P3B.2 + P3B.3); complete R01–R06 residuals on PR #2551; preserve three-segment floor **267** tests / **32** suites; four-segment floor **298** tests / **39** suites; **no workflow YAML**, **no merge/deploy/production** |

**Verbatim owner attestation (2026-11-30):**

> Ich genehmige USR-P3B3-CI-01 ausdrücklich. Die verpflichtende P3B.3 Product-Gate-Integration als viertes Segment innerhalb von PR #2551 in der kombinierten `usr-p3a3-postgres-gate.sh`-Attestierung (P3A + P3B.1 + P3B.2 + P3B.3) sowie die abschließende Behebung der identifizierten Sicherheits- und Evidence-Restpunkte R01–R06 sind autorisiert. Die Drei-Segment-Baseline von 267 Tests und 32 Suites muss erhalten bleiben; die Vier-Segment-Kombination erfordert mindestens 298 Tests und 39 Suites. Keine Workflow-YAML-Änderung, kein Merge, kein Deployment, keine Produktionsaktivierung und keine Feature-Flag-Aktivierung. Erstelle den gebündelten finalen Cursor-Prompt.

**Evidence:** [USR_P3B3_GLOBAL_ACCOUNT_LIFECYCLE.md](../evidence/USR_P3B3_GLOBAL_ACCOUNT_LIFECYCLE.md).

## USR-P3B.4 frontend integration (2026-12-01)

| ID | Status | Decision |
|----|--------|----------|
| **USR-P3B4-OWN-01** | **OWNER_APPROVED** | `EXISTING_DELETION_SECURITY_PARITY` — retain governed `DELETE /admin/users/:id` via retention module; integrate into canonical privileged orchestration; **no** new comprehensive privacy-management or deletion-assessment dashboard |
| **USR-P3B4-OWN-02** | **OWNER_APPROVED** | `MASTER_BILLING_OUT_OF_SCOPE` — **no** platform-wide MASTER_BILLING grant/revoke UI in P3B.4; existing backend and authorized surfaces unchanged |

**Verbatim owner attestation (2026-12-01):**

> Ich genehmige USR-P3B4-OWN-01: EXISTING_DELETION_SECURITY_PARITY sowie USR-P3B4-OWN-02: MASTER_BILLING_OUT_OF_SCOPE. Ich autorisiere die vollständige P3B.4B-Implementierung in einem zusammenhängenden PR einschließlich der identifizierten API-Vertragskorrekturen. Keine neue IAM-Architektur, kein Merge, kein Deployment, kein Produktionszugriff und keine Feature-Flag-Aktivierung. Erstelle den vollständigen Cursor-Prompt.

## USR-P3B.4 SEAL-C CI heap configuration (2026-12-06)

| ID | Status | Decision |
|----|--------|----------|
| **OWN-CI-01** | **OWNER_APPROVED** | `RETAIN_TYPECHECK_HEAP_CONFIGURATION` — retain existing V8 heap limits only: Dashboard P2B5 gate manifest **12288** MB; Vehicle Detail production-readiness workflow backend typecheck **8192** MB; Legal Documents production-readiness workflow backend typecheck **8192** MB; conditional on sufficient GitHub runner resources; **no** further heap increases, runner-size changes, disabled typechecks, or additional workflow YAML |

**Verbatim owner attestation (2026-12-06):**

> Ich genehmige OWN-CI-01: RETAIN_TYPECHECK_HEAP_CONFIGURATION mit Dashboard 12288 MB sowie Vehicle und Legal jeweils 8192 MB, unter der Voraussetzung ausreichender Runner-Ressourcen. Keine weiteren Workflow-Änderungen, kein Merge, kein Deployment und kein Produktionszugriff. Erstelle den abschließenden SEAL-C Cursor-Prompt.

**OWN-CI-01 heap impact (`33ce3be38` vs prior shell-only backend `tsc`):** Before, P2B5 `GATE_TYPECHECK` applied `NODE_OPTIONS=--max-old-space-size=12288` only to `backend` `npx tsc --noEmit`. After `33ce3be38`, the same **12288** MB cap applies to the **entire** manifest shell (backend `tsc` + frontend `npm ci` + `npx tsc -b`). CI attestation on `33ce3be38`: P2B5 + critical gates green once; empty-commit retriggers still OOM-flake at authorized caps. **Owner decision open (not implemented):** whether to export the 12288 shell-wide pattern to other workflows or revert to backend-only export — no further manifest edits in SEAL-C closeout.

**#2554 ↔ `main` after #2559 merge (2026-12-07):** PR #2554 integrates merged **#2559** `bounded-typecheck.mjs --ci` for `GATE_TYPECHECK` — **no** remaining dashboard-manifest deviation vs `main` for typecheck; **no** shell-wide `12288` export on #2554 (Vehicle/Legal workflow YAML restored to `main` caps). Shell-wide export question **moot** for dashboard gate on current `main` lineage.

**Approved paths (frozen under this decision):**

- `backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json` — `GATE_TYPECHECK` `NODE_OPTIONS=--max-old-space-size=12288` (exported for backend **and** frontend `tsc` legs; same approved cap)
- `.github/workflows/vehicle-detail-production-readiness.yml` — backend typecheck `NODE_OPTIONS=--max-old-space-size=8192`
- `.github/workflows/legal-documents-production-readiness.yml` — backend typecheck `NODE_OPTIONS=--max-old-space-size=8192`

**Not authorized:** further workflow mutations, gate weakening, merge, deploy, production access.

**Operational evidence:** successful exact-HEAD certification at `5b3cf4c7a1ca62f83843210a51958ce42e6c84f8` (see PR #2554 SEAL-C attestation). Original OOM at 6144 MB (Typecheck) documented on predecessor SHAs; PG harness MFA TOTP window correction at `8cce18e3534d241dacda723a4102d082d015a7f7` preserved.

Historical org/IAM decisions remain in `architecture/organizations/` and flat `architecture/IAM_*.md`.