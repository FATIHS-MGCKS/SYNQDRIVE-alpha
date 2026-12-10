# PDI-P1 — Cross-workstream isolation contract

**Refreshed:** 2026-12-10 · **Baseline main:** `ae68a7f51713c54e210d448df42cfca48fcb8c0a`  
**Prior:** [PDI_P0_WORKSTREAM_COLLISION_MATRIX.md](PDI_P0_WORKSTREAM_COLLISION_MATRIX.md)

## Active workstreams (open PR sample)

| Workstream | PR / ref | Owner authority | Read dep | Write conflict | Coordination | Allowed PDI touch | Forbidden | Sequence | Block |
|------------|----------|-----------------|----------|----------------|--------------|-------------------|-----------|----------|-------|
| Master Dashboard V2 | #2601 | Platform Admin | KPI links optional | Low | Notify on nav/KPI | PDI hub only | Dashboard scaffold in PDI PR | After read contracts stable | No |
| Billing / Pricebook | #2603, #2602 | Billing | None | Low | None | None | `billing.module` | Independent | No |
| HM P2 | #2595 | High Mobility / VO | Intelligence bindings | Medium | Read-only bindings | PDI module + MA UI | HM webhook/inbox | HM before misleading binding UX | No |
| Smartcar | (no open PDI PR) | Smartcar module | Intelligence | Low | Display only | Read APIs | Smartcar OAuth | Independent | No |
| DIMO | Ongoing sync | DIMO Integration | Mirror reads | Low | No mirror writes | Monitoring loader | DIMO tables write | Independent | No |
| Vehicle Onboarding V2B | #2528, #2509 | VO | Operational search / projections | Medium | SEC-GAP-003 typeahead | Wrapped `admin/vehicles/operational` | `listAll(300)` pattern | COORDINATION picker | PHASE_SPECIFIC (picker) |
| VDC | — | Vehicle & Device Connectivity | Runtime link | **High** conceptual | Boundary reviews | Cross-link only | `PhysicalDeviceState` ownership | PDI-VDC boundary doc | **Gate** |
| Users & IAM / MFA | #2436 | Users & Invites | Step-up + plate field policy | Medium | PDI-TD-IAM-* | PDI consumes guards only | IAM-owned policy files | Before intel GA | PHASE_SPECIFIC (intel/plate) |
| APDS | #2407 | APDS | Shadow identity link | Low | Read-only cross-nav | URL helpers | APDS execution | Independent | No |
| Shared Prisma | Any migration PR | Multi-module | `PhysicalDevice*` | **High** | Serialize migrations | Dedicated PDI migration PR only | Concurrent schema edits | Single migration owner | **Yes** if concurrent |
| Shared Master UI | FEUX | MAUX | `DetailDrawer`, header | Medium | Use patterns | `frontend/src/master/physical-device-inventory/**` | Fork design system | Independent | No |
| Shared i18n | Global | Internationalization | `master.physicalDeviceInventory.*` | Low | Key-only PRs | Locale files for PDI keys | `i18n:check` weakening | Independent | No |
| Master Intelligence / VSI | Cross-nav tests | VSI | `admin/master-intelligence/pdi` | Medium | Reuse URL helpers | Panel in drawer | New param namespaces | Independent | No |

No open PR titled PDI V2; **no branch collision** on `cursor/pdi-p1-target-architecture-b41f`.

## PDI implementation write scope (proposal)

**Allowed (future P2):**

- `architecture/physical-device-inventory/**`
- `backend/src/modules/physical-device-inventory/**`
- `frontend/src/master/physical-device-inventory/**`
- `frontend/src/i18n/**/master/physicalDeviceInventory*.ts` (or established key paths)
- `frontend/src/lib/physical-device-inventory.types.ts`
- Targeted tests under same trees

**Forbidden without separate coordination PR:**

- `schema.prisma` (unless admitted migration workstream)
- HM / DIMO / Smartcar provider modules
- VDC connectivity domain files
- IAM policy source of truth changes
- CI workflow / i18n inventory JSON bulk edits
- Production env / flag activation

## Dependency classification (security seal)

| Dependency | Class |
|------------|--------|
| Plate IAM mapping | COORDINATION_REQUIRED — **non-blocking** for hub/drawer without plate |
| Intelligence MFA action | PHASE_SPECIFIC_BLOCKER — intelligence panel |
| VO install search filter | COORDINATION_REQUIRED — install picker only |
| Concurrent Prisma migration | WORKSTREAM_BLOCKER if concurrent |
| VDC semantic merge | WORKSTREAM_BLOCKER (forbidden) |

**WORKSTREAM_BLOCKERS:** None for overall PDI V2 plan admission — only isolated capabilities fail-closed.

**OTHER_WORKSTREAMS_MODIFIED (P1 seal):** NO