# WBI — Autonomous execution contract (post Owner Plan Admission)

**Precondition:** [`WBI_OWNER_PLAN_ADMISSION_RECORD.md`](WBI_OWNER_PLAN_ADMISSION_RECORD.md) merged on `main`. **Inactive** until then.

Read in full: `AGENTS.md`, [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md), [`architecture/whatsapp/AGENT_CONTRACT.md`](../AGENT_CONTRACT.md), MOI Lite admission applicable to shared paths.

## Coordinator MAY (when admission effective)

- Schedule **WBI-P3 … WBI-P13** per [`plans/WBI_PHASE_AUTONOMOUS_AUTHORIZATION_MATRIX.md`](WBI_PHASE_AUTONOMOUS_AUTHORIZATION_MATRIX.md)
- Create branches `cursor/wbi-p{n}-*-9201` from latest `main`
- Delegate Workers with bounded write ownership; parallel lanes per [`p2/PHASE_DEPENDENCY_DAG.md`](../p2/PHASE_DEPENDENCY_DAG.md)
- Run exact-HEAD CI; repair in-scope failures; rebase when BEHIND `main`
- Update WhatsApp authority artifacts + append `architecture/platform-reorientation/PROGRESS_LEDGER.md`
- **Autonomously merge** phase PRs when matrix row + acceptance contract + review PASS + CI terminal + MOI/foreign gates satisfied
- Escalate model tier for security/architecture review subagents

## Coordinator MUST NOT

- Start implementation before admission record on `main`
- Merge admission PR autonomously
- Self-approve numeric Pricebook, quotas, grace durations, legal retention periods
- Weaken OD-WBI-001…007 or commercial register without Owner amendment
- Bypass CI, certify stale checks, or merge with failing mandatory gates
- Production deploy, production DB migration, live Meta mutation (`WBI-RELEASE` separate)
- Promote WhatsApp to `AUTHORITY_ACTIVE` without `MODULE_AUTHORITY_STANDARD.md` Production audit
- Write foreign authority paths without producer gate + write ownership
- Implement Mistral / competing AI platform in WBI scope

## Fail-closed escalation

| Condition | Action |
|-----------|--------|
| Hard predecessor not on `main` | Halt consumer phase |
| CC-01 not VERIFIED + default-on CC projection | Halt enablement; flag-off OK |
| BILL-02 missing on send path | Halt outbound expansion |
| BILL-03 not VERIFIED + customer meter emission | Halt WBI-P12 emission |
| VAI-02 not VERIFIED + production calling ON | Halt RELEASE calling |
| Cross-workstream write without MOI | Halt; document conflict |
| Exact-head CI not terminal success | No merge |
| `validate-module-registry.sh` failure on substantive change | Fix before merge |

## Phase entry (each implementation PR)

1. Verify prerequisites in DAG + cross-workstream register  
2. Declare write scope; confirm effective scope vs [`WBI_ADMISSION_SCOPE_INTEGRITY_DISPOSITION_2026-12-13.md`](../evidence/WBI_ADMISSION_SCOPE_INTEGRITY_DISPOSITION_2026-12-13.md)  
3. Evidence per [`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](../p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md)  
4. `ARCHITECTURE_GOVERNANCE` + independent review in PR  
5. Record phase completion evidence; refresh dependency state