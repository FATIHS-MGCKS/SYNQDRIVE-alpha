# Master Dashboard V2 P3–P9 — owner decision register

Classifications: **ALREADY_APPROVED** · **PROPOSED** · **OWNER_DECISION_REQUIRED** · **DEFERRED_TO_EXTERNAL_AUTHORITY** · **PRODUCTION_ONLY**

Do not invent Owner approvals. Where a decision was approved in P2, cite PAD-DEC / OD-* IDs.

## ALREADY_APPROVED (binding — do not re-litigate)

| ID | Topic | Phase | Source |
|----|-------|-------|--------|
| PAD-DEC-003 | Canonical `shared/platform-operational-status/` | P3 consumes | DECISION_REGISTER.md |
| PAD-DEC-011 / OD-R2-01 | Live monitoring authority — **mandatory in P3** | P3 | P2A_R2_OWNER_APPROVED_FINAL_REMEDIATION |
| PAD-DEC-012 / OD-R2-02 | Platform-wide replica coverage + fail-closed HEALTHY | P3 | same |
| PAD-DEC-013 / OD-R2-03 | Verification observation-time only | P3+ | same |
| PAD-DEC-014 / OD-R2-04 | Stable incident/source identities | P6 | same |
| PAD-DEC-015 / OD-R2-05 | Same-signal critical resolution | P6 | same |
| PAD-DEC-016..024 | P2B authorization, cache, timeout, errors, CI | preserved | P2B evidence |
| PAD-DEC-025 | Dependency admission capacity | P3 polling | P2B3 evidence |
| PAD-DEC-026..028 | P2A+P2B accepted; P2C authorized; P3 deferrals not P2C blockers | baseline | P2B_FINAL_GOVERNANCE_CLOSEOUT |
| OD-P2C-01..04 | Localization, formatting, status, polling defer optimization | P2C done; poll opt → P3 | P2C evidence |
| OD-P2B-07/08 | No infra in consumer APIs; canonical safe errors | preserved | PAD-DEC-022/023 |

## OWNER_DECISION_REQUIRED (material — blocks execution admission or phase entry)

| ID | Topic | Current behavior | Proposed target | Alternatives | Trade-offs | Security / ops | Recommended | Blocks |
|----|-------|------------------|-----------------|--------------|------------|----------------|-------------|--------|
| **OD-MD-PLAN-ADMIT** | Admit P3–P9 execution contract | No admitted Coordinator contract | Pin immutable plan SHA + autonomous merge matrix | Ad-hoc Owner prompts per PR | Autonomy vs control | Merge blast radius | Admit after independent plan review PASS | **All implementation** |
| **OD-MD-P3-CACHE-POLICY** | Redis cache TTL/invalidation for dashboard read model | P2B cache session + R9 rules; no unified read-model cache | Per-section TTL from SOURCE_FRESHNESS matrix + auth-safe keys | No cache; CDN-only | Freshness vs load | Tenant leakage if keys wrong | Section-scoped TTL + MASTER_ADMIN scope only | P3-PR3 merge |
| **OD-MD-P3-POLL-BUDGET** | Polling interval optimization | OD-P2C-04 preserved P2 intervals | Owner-approved targets vs P2B.3 budgets | Keep P2 intervals | UX vs backend load | Admission saturation | Measure in P3-PR6; adopt if within PAD-DEC-025 | P3-PR6 |
| **OD-MD-P4-DENOMINATOR** | Unknown vs inactive org/user classes | Partial unknown buckets in UI | Explicit denominator contract in API | Hide unknowns | Accuracy vs simplicity | Misleading KPIs | Explicit `unknown` + `notApplicable` enums | P4-PR2+ |
| **OD-MD-P5-BILLING-KPI-SCOPE** | Which Billing P3–P7 counters are dashboard-authoritative | Billing plan **ADMITTED**; dashboard uses ad-hoc aggregates | Consume billing read ports only; gate on billing phase exit | Duplicate SQL in platform-admin | Duplication vs latency | Financial misstatement | **DEFERRED_TO_EXTERNAL_AUTHORITY** until billing phase provides contract | P5 entry |
| **OD-MD-P5-CURRENCY-DISPLAY** | Monetary presentation without fake precision | P2C.2 fail-closed currency validation; limited consumer wiring | Display only billing-provided minor units + ISO codes | Client-side conversion | FX risk | Misleading revenue | No dashboard FX; billing authority only | P5-PR2 |
| **OD-MD-P6-COMMERCIAL-VS-TECH** | Billing failures in technical health | PAD-CON-007; OD7 partial | Separate commercial attention channel | Keep override | Operator confusion | False critical | Commercial slice in Action Center, not `overall` technical | P6-PR2 |
| **OD-MD-P7-RETENTION** | Historical fact retention windows | No authoritative historical store | Owner-defined retention + GDPR erasure hooks | Infinite retention | Storage vs compliance | Privacy violation | **OWNER_DECISION_REQUIRED** before P7-PR3 merge | P7-PR3 |
| **OD-MD-P7-REPORTING-TZ** | Reporting timezone for Master Admin | UTC storage assumed | Owner default reporting TZ + explicit API field | Per-user TZ only | Consistency vs locale | Wrong day boundaries | UTC store + `reportingTimeZone` parameter | P7-PR1 |
| **OD-MD-P7-BACKFILL** | Historical backfill scope | No backfill | Owner-approved backfill windows + idempotent jobs | Forward-only | Cost vs value | DB load | Phased backfill with caps | P7-PR4 |
| **OD-MD-P8-IA** | Overview / Business / Technical IA | Single dashboard surface (P2) | Three-hub structure per plan | Keep monolith page | Navigation complexity | Permission leaks | Owner review of wireframes + FEUX inventory update | P8-PR1 |
| **OD-MD-P9-RELEASE-AUTH** | Production release | **DENIED** | Separate from P9 merge | — | — | Production risk | P9 stops at `RELEASE_READY_*` | P9 exit |

## PROPOSED (plan default — needs Owner confirmation at admission bundle)

| ID | Proposal | Recommended phase |
|----|----------|-------------------|
| OD-MD-P3-MODULE-NAME | `backend/src/modules/master-dashboard-read-model/` as composition module name | P3-PR1 |
| OD-MD-P6-HM-SIGNALS | Consume HM operational signals via documented ports when HM phases admit | P6-PR4 (gated) |
| OD-MD-P8-A11Y-TARGET | WCAG 2.2 AA on new P8 surfaces; extend P2C.4 contrast tokens | P8-PR7 |

## DEFERRED_TO_EXTERNAL_AUTHORITY

| ID | External workstream | Dashboard action |
|----|---------------------|------------------|
| OD-MD-EXT-BILLING-P3-P7 | Billing admitted plan `9993e654…` | P5 **dependency gates** on billing phase exits |
| OD-MD-EXT-HM-P1-P8 | HM plan **NOT_ADMITTED** | P6 consumes only when HM exposes neutral ops contracts |
| OD-MD-EXT-PPC-V2 | Product catalog V2 acceptance hold | P5 product attribution uses catalog read APIs only |
| OD-MD-EXT-IAM-USR | Users & Invites P2D+ | P4 identity metrics use IAM read contracts |

## PRODUCTION_ONLY

| ID | Topic | Notes |
|----|-------|-------|
| OD-MD-PROD-PROM-COVERAGE | Prometheus target completeness for PAD-DEC-007 | Production read-only validation; not a merge gate for P3 repo CI |
| OD-MD-PROD-BACKUP-RESTORE | PAD-GAP-005 offsite/restore | P6 displays only verified evidence; no fabricated HEALTHY |

## Owner batch authorization (recommended)

Owner may authorize in one bundle before **OD-MD-PLAN-ADMIT**:

1. Plan admission + default autonomous merge matrix (per phase, implementation PRs only).
2. OD-MD-P7-RETENTION + OD-MD-P7-REPORTING-TZ + OD-MD-P7-BACKFILL bounds.
3. OD-MD-P8-IA acceptance (Overview / Business / Technical).
4. Explicit **denial** reaffirmed for production deploy until **OD-MD-RELEASE-AUTH**.