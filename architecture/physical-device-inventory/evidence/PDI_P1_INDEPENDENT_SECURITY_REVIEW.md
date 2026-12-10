# PDI-P1 — Independent security and architecture review

| Field | Value |
|-------|-------|
| **reviewer_id** | `independent-agent` |
| **reviewed_commit_sha** | `168a6e670c4edec21f07ad8bca619136dc971ece` |
| **reviewed_branch** | `cursor/pdi-p1-target-architecture-b41f` |
| **scope** | Documentation under `architecture/physical-device-inventory/` only (PDI-P1 target architecture + Owner decision consolidation) |
| **reviewer_stance** | Independent; did not author PDI-P1 deliverables |
| **prerequisite_read** | Repository root [`AGENTS.md`](../../../AGENTS.md) (full) |

## Executive summary

The PDI-P1 documentation set is substantially complete: nine Owner decisions are recorded, the reconciled security contract articulates plate default-deny, MFA operation matrix, vehicle install search, and mutation revalidation targets, all **16** P0 findings map to target requirements, and PDI / VDC / provider boundaries are normative in P1 artifacts. The branch diff against base `ae68a7f51713c54e210d448df42cfca48fcb8c0a` is **architecture-only** (no runtime/schema changes).

**One blocking inconsistency** remains in the canonical [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md): **PDI-DEC-OD-003** still lists an **OPEN** sensitive-read **classification** gap while **PDI-DEC-SEC-GAP-002** and [`PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md`](PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) already seal policy classification for intelligence and connection-episode routes. Until the decision register is reconciled, implementers may read conflicting authority on whether sensitivity is decided.

---

## Scope checklist

| # | Item | Result | Notes |
|---|------|--------|-------|
| 1 | Nine Owner decisions present and `APPROVED` (OD-001–005, VDC boundary, SEC-GAP-001–003) | **PASS** | [`DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md); cross-linked from [`PDI_P0_OPEN_OWNER_DECISIONS.md`](PDI_P0_OPEN_OWNER_DECISIONS.md), seal, completion evidence |
| 2 | Security contract internal consistency (roles, surfaces, status labels) | **PASS** | [`PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md`](PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) |
| 3 | Plate default-deny (policy + surfaces + legacy transition) | **PASS** | SEC-GAP-001, security contract § License plate; drawer contract field matrix; backend API search response rule |
| 4 | MFA / step-up mappings (inventory vs intelligence vs mutations) | **PASS** | Aligns with P0 code anchors cited in decisions; intelligence **fail-closed** until `PDI-TD-IAM-MFA-001` — explicit, not silent downgrade |
| 5 | Vehicle typeahead (SEC-GAP-003) — bounded search, VO reuse, no client trust | **PASS** | Decision register, backend target contract, drawer contract, approved requirements |
| 6 | Mutation revalidation independent of search results | **PASS** | SEC-GAP-003 policy, security contract § Assignment revalidation, backend target contract |
| 7 | Cross-document consistency: decisions ↔ security contract ↔ traceability | **FAIL** | OD-003 `REMAINING_GAPS` vs SEC-GAP-002 / operation matrix (see blocking finding) |
| 8 | Sixteen baseline findings — count and severity distribution | **PASS** | Register counts 16 (P1=3, P2=11, P3=2); matrix rows **16**; seal attestation matches |
| 9 | Sixteen findings — traceability to target requirements | **PASS** | [`PDI_P1_FINDINGS_TARGET_TRACEABILITY_MATRIX.md`](PDI_P1_FINDINGS_TARGET_TRACEABILITY_MATRIX.md) — **0** without target requirement |
| 10 | PDI / VDC / VO / provider boundaries | **PASS** | [`governance/AUTHORITY_BOUNDARIES.md`](../governance/AUTHORITY_BOUNDARIES.md) Owner VDC acceptance; [`PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md`](PDI_P1_DATA_PROVIDER_IDENTITY_CONTRACT.md); cross-workstream isolation |
| 11 | Documentation-only scope (no application/runtime diff in PDI-P1 workstream) | **PASS** | `git diff ae68a7f51..168a6e670` → paths under `architecture/**` only; completion evidence `Runtime code changed: NO` |
| 12 | Implementation / production activation not implied | **PASS** | Repeated in decisions, target architecture, seal (`Implementation authorized: NO`) |
| 13 | P0 immutable evidence not rewritten | **PASS** | P0 seal/findings register unchanged; P0 seal still records `PDI_VDC_OWNER_ACCEPTANCE=PENDING` (historical snapshot — superseded by P1 boundary acceptance, not a P1 defect) |

---

## Owner decisions (OD-001 … OD-005, VDC, SEC-GAP-001–003)

| ID | Canonical entry | Policy sealed | Technical mapping documented | Reviewer assessment |
|----|-----------------|---------------|------------------------------|---------------------|
| OD-PDI-001 / PDI-DEC-OD-001 | Unified hub | Yes | N/A (IA) | Coherent with traceability F01–F03, F09–F011, F014 |
| OD-PDI-002 / PDI-DEC-OD-002 | Projections + permission-based display | Yes | `IMPLEMENTATION_PENDING` / IAM plate | Aligns with F05–F07; plate deferred to SEC-GAP-001 |
| OD-PDI-003 / PDI-DEC-OD-003 | Risk-based MFA, reuse IAM | Yes | Partial — see **BLOCK** | **Conflict** in `REMAINING_GAPS` (below) |
| OD-PDI-004 / PDI-DEC-OD-004 | Production writes default-off | Yes | VERIFIED operator gates cited | Aligns with F-016, cert contract |
| OD-PDI-005 / PDI-DEC-OD-005 | No premature `AUTHORITY_ACTIVE` | Yes | Production baseline NOT_STARTED | Consistent with MAS and [`PRODUCTION_BASELINE.md`](PRODUCTION_BASELINE.md) |
| PDI-VDC-BOUNDARY-001 | Strict PDI vs VDC split | Yes | Cross-links VDC semantic map | Resolves P0 seal “acceptance pending” in **P1** boundaries doc only |
| PDI-SEC-GAP-001 | Plate default-deny | Yes | `UNMAPPED` / PDI-TD-IAM-PLATE-001 | Consistent across security contract, drawer, API, feature parity matrix |
| PDI-SEC-GAP-002 | Intelligence step-up | Yes | `PDI-TD-IAM-MFA-001` fail-closed | Operation matrix marks sensitive routes; candidate `MASTER_AUDIT_EXPORT` vs new action explicitly unresolved |
| PDI-SEC-GAP-003 | Server vehicle typeahead + revalidation | Yes | `PDI-TD-VO-SEARCH-001` | Forbids `listAll(300)` pattern; mutation revalidation specified |

---

## Security contract deep check

### License plate default-deny

- **Policy:** `MASTER_ADMIN` does not imply plate visibility — stated in security contract and SEC-GAP-001.
- **Enforcement target:** server-side JSON omission on all listed surfaces (including monitoring snapshot and search rows).
- **Legacy:** explicit non-regression note that monitoring currently returns plates — transition to omission-first is documented and acceptable until serializer ships.
- **No contradiction** with SEC-GAP-001 `FORBIDDEN` frontend-only masking.

### MFA mappings

| Route class | Target sensitivity | Step-up (target) | Mapping status in contract |
|-------------|-------------------|------------------|----------------------------|
| Inventory list/detail/summary | Standard | `MASTER_PLATFORM_SETTINGS` (class guard) | TECHNICAL_MAPPING_VERIFIED |
| Identity monitoring live snapshot | Standard (ops triage) | Same as inventory controller | VERIFIED — plate still subject to SEC-GAP-001 omission, not extra MFA |
| Intelligence + connection episodes | Sensitive | IAM-assigned action; fail-closed until mapped | CROSS_AUTHORITY_DEPENDENCY |
| Mutations / install | Privileged | `MASTER_INTEGRATIONS` + server revalidation | Writes VERIFIED; revalidation IMPLEMENTATION_PENDING |

**Note:** Live snapshot remaining “standard read” while carrying vehicle/drift context is a deliberate Owner risk tradeoff (OD-003 / SEC-GAP-002 split). Plate minimization is handled by SEC-GAP-001, not by promoting monitoring to intelligence-tier MFA. Documented and acceptable for P1.

### Vehicle typeahead and mutation revalidation

- Preferred VO operational search reuse is consistent across decision register, backend contract, and SEC-GAP-003.
- **Mutation revalidation** steps (device/vehicle resolve, role, step-up, flags, business rules, ignore stale client search) are aligned across security contract, SEC-GAP-003, backend contract, and verification cert contract scenarios.

### Open technical dependencies (expected, not Owner decisions)

| ID | Class | Documented in decomposition |
|----|-------|------------------------------|
| PDI-TD-IAM-PLATE-001 | COORDINATION | Yes — non-blocking for non-plate features |
| PDI-TD-IAM-MFA-001 | PHASE_SPECIFIC_BLOCKER (intel GA) | Yes |
| PDI-TD-VO-SEARCH-001 | COORDINATION (picker) | Yes |

---

## Sixteen baseline findings traceability

| Check | Result |
|-------|--------|
| Register total | 16 |
| Matrix rows | 16 |
| Severity sum | 0+3+11+2 = 16 |
| Findings without P1 target | 0 |
| F-012 governance closed in matrix | Documented as doc-only close (authority bootstrap) — acceptable for P1 scope |
| F-013 intelligence step-up | Maps to OD-003 + SEC-GAP-002; phase blocker explicit |
| F-008 test defect | P1 remediation design linked; not conflated with security seal |

**Historical P0 register fields** (e.g. F04/F06 `Owner decision | NO`) were **not** rewritten; P1 traceability correctly maps findings to **post-approval** Owner decisions. Not treated as a P1 documentation defect.

---

## PDI / VDC / provider boundaries

- **VDC:** `PhysicalDeviceState`, episodes, plug/runtime — owned by VDC; PDI read-only cross-links only — consistent in boundaries, data provider contract, target architecture diagram, isolation contract (**VDC semantic merge = forbidden**).
- **VO:** canonical `Vehicle`; PDI assignments reference IDs; install search delegates to operational read — no duplicate registry.
- **DIMO/HM/Smartcar:** read bindings/mirror for monitoring/intelligence; no credential or mirror **write** from PDI — matches AGENT_CONTRACT firewall expectations cited in P0 evidence.

**PDI-GAP-001** (plate IAM mapping) remains **OPEN** in boundaries “Unresolved conflicts” while SEC-GAP-001 policy is **APPROVED** — intentional split (policy vs technical mapping), not a contradiction.

---

## Findings

### Blocking

| ID | Severity | Summary | Evidence | Remediation |
|----|----------|---------|----------|-------------|
| **PDI-P1-REV-BLOCK-001** | Documentation / governance | **PDI-DEC-OD-003 `REMAINING_GAPS`** still states **OPEN** classification for “PDI intelligence aggregate read vs per-device inventory list/detail,” implying sensitivity is undecided. **PDI-DEC-SEC-GAP-002** (APPROVED) and the P1 security contract **operation matrix** already classify `admin/master-intelligence/pdi/*` intelligence and connection-episode routes as **Sensitive** with fail-closed step-up pending IAM mapping. Canonical [`DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md) must be updated so OD-003 `REMAINING_GAPS` references SEC-GAP-002 for **policy classification** and limits OPEN items to **IAM action assignment** (`PDI-TD-IAM-MFA-001`), optionally clarifying whether any **aggregate** intelligence endpoint exists. | OD-003 L55 vs SEC-GAP-002 L120–128; security contract L36–37 | Edit **OD-003 `REMAINING_GAPS` only** (or add explicit “superseded by SEC-GAP-002 for route classification” pointer). Re-run independent review or Owner ack of register fix. |

### Non-blocking

| ID | Severity | Summary |
|----|----------|---------|
| PDI-P1-REV-NB-001 | Navigation | [`README.md`](../README.md) mandatory entry line lists Owner decisions “OD-PDI-001–005” only; omits VDC boundary and SEC-GAP-001–003 in the caption (register file itself is complete). |
| PDI-P1-REV-NB-002 | Wording | [`PDI_V2_TARGET_ARCHITECTURE.md`](../PDI_V2_TARGET_ARCHITECTURE.md) invariant 4 still says “document unresolved sensitive-read gaps” while security contract states “Open Owner decisions: None”; policy gaps are closed — residual gap is IAM **mapping** only. |
| PDI-P1-REV-NB-003 | Seal hygiene | [`PDI_P1_FINAL_SECURITY_DECISION_SEAL.md`](PDI_P1_FINAL_SECURITY_DECISION_SEAL.md) “Seal HEAD” placeholder defers to completion evidence; independent review was pending at seal authorship (this artifact). |
| PDI-P1-REV-NB-004 | Test baseline | PDI-P0-F-008 remains a known failing unit test on `main`; P1 documents remediation design but does not claim fix — acceptable for docs-only P1. |
| PDI-P1-REV-NB-005 | Intelligence MFA candidate | Security contract lists `MASTER_AUDIT_EXPORT` vs new step-up action as under review — correct fail-closed stance; IAM workstream must resolve before intel GA (already flagged PDI-TD-IAM-MFA-001). |

---

## final_verdict

**HOLD**

**Rationale:** PDI-P1 is suitable as a **target architecture and security policy baseline** with clear P2 dependencies, but merge/seal of the **canonical decision register** should not proceed until **PDI-P1-REV-BLOCK-001** is resolved. All other reviewed checklist items **PASS**.

**After unblock:** Expect **PASS** contingent on OD-003 `REMAINING_GAPS` reconciliation; no code implementation is required for that fix.

---

## Reviewer attestations

| Attestation | Value |
|-------------|-------|
| Read full `AGENTS.md` | Yes |
| Inspected PDI-P1 security seal + completion evidence | Yes |
| Verified findings count 16/16 traceability | Yes |
| Verified branch diff documentation-only vs `ae68a7f51` | Yes |
| Codebase spot-check | Not required for scope; P1 cites existing controller paths and aligns with P0 security matrix observations |
| Implementation authorized by this review | **NO** |

---

*This review is evidence for [`PDI_P1_FINAL_SECURITY_DECISION_SEAL.md`](PDI_P1_FINAL_SECURITY_DECISION_SEAL.md) § Independent review and [`PDI_P1_COMPLETION_EVIDENCE.md`](PDI_P1_COMPLETION_EVIDENCE.md).*

---

## Re-review after reconciliation

| Field | Value |
|-------|-------|
| **reviewed_commit_sha** | `14a93e0c97a2fce7813c5a98b282a1f0a2750b6f` |
| **reviewed_branch** | `cursor/pdi-p1-target-architecture-b41f` |
| **blocker PDI-P1-REV-BLOCK-001 RESOLVED** | **yes** |

### Verification (OD-003 ↔ SEC-GAP-002 ↔ security contract)

At this commit, **PDI-DEC-OD-003** `REMAINING_GAPS` in [`DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md) no longer implies undecided sensitive-read **classification**. It states that sensitivity is **classified** in [`PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md`](PDI_P1_SECURITY_PRIVACY_AUTHORIZATION_CONTRACT.md) (intelligence + connection episodes = **Sensitive**), and that **IAM `STEP_UP_ACTION` assignment** alone remains **IMPLEMENTATION_PENDING** (`PDI-TD-IAM-MFA-001`) **per PDI-DEC-SEC-GAP-002**.

That matches **PDI-DEC-SEC-GAP-002** (policy sealed; operation matrix in security contract; fail-closed until IAM maps step-up) and the contract operation matrix (device intelligence and connection episodes marked **Sensitive** with **CROSS_AUTHORITY_DEPENDENCY** for step-up mapping). The prior governance conflict (OPEN classification vs sealed SEC-GAP-002 policy) is **absent**; residual OPEN work is technical IAM coordination only, as expected for P1.

Checklist item **#7** (cross-document consistency: decisions ↔ security contract ↔ traceability) would read **PASS** on re-review. Prior **HOLD** rationale is satisfied without code changes.

### final_verdict

**PASS**