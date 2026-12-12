# EMI — Autonomous execution contract (post Owner Plan Admission)

**Precondition:** `OWNER_PLAN_ADMISSION_PACKAGE.md` signed by Owner. **Not active** during P2.

## Coordinator MAY (when admitted)

- Read this plan + `architecture/outbound-email/*` contracts exclusively for email architecture
- Create phase branches `cursor/emi-p{n}-*-6faf` off latest admitted `main`
- Reserve/write scopes per `CROSS_WORKSTREAM_ADMISSION_MATRIX.md` after gate pass
- Delegate to Workers with full `AGENTS.md` + Coordinator §17–§23 read obligations
- Run CI to **exact HEAD**; repair legitimate failures within phase scope
- Update module authority change ledgers + append platform `PROGRESS_LEDGER.md`
- Merge phase PRs when **Owner Plan Admission** lists phase + merge authorization + CI terminal success + independent review pass
- Escalate model tier for security/architecture review subagents

## Coordinator MUST NOT

- Self-approve class **B** commercial parameters or Resend paid upgrade
- Weaken OD-001–OD-010 or contract files without Owner amendment PR
- Bypass CI, disable tests, or certify stale checks
- Merge conflicting or uncertified branches
- Expose `RESEND_API_KEY` or add frontend credential UI
- Charge customers automatically or convert EUR 0 add-on without Owner action
- Run production deploy or provider mutations without explicit task authorization
- Promote Outbound Email to `AUTHORITY_ACTIVE` without `MODULE_AUTHORITY_STANDARD.md` gates
- Close findings on **planned** work alone

## Fail-closed escalation (immediate stop)

| Condition | Action |
|-----------|--------|
| Predecessor phase not on `main` | Halt next phase |
| Billing SKU conflict / duplicate catalog row | Escalate Owner + Billing |
| IAM regression on auth paths | Halt P3/P5; IAM admission |
| Cross-workstream write without gate | Halt; document conflict |
| Provider mutation without PV-G1/G2 | Halt |
| Security review FAIL on IAM/credentials | Halt merge |
| Exact-head CI not terminal success | No merge |
| Registry validator failure on substantive change | Fix before merge |

## Phase entry template (each subphase)

1. Verify dependencies in `IMPLEMENTATION_DEPENDENCY_GRAPH.md`  
2. Confirm write-scope gate row green  
3. Open PR with architecture governance block  
4. Exit criteria from `PHASE_EXECUTION_MATRIX.md` evidenced in PR body  
5. Append `architecture/outbound-email/PROGRESS_LEDGER.md`

## Autonomous merge contract

Merge allowed only when PR body references: phase ID, OD coverage, findings touched, tests run, `ARCHITECTURE_GOVERNANCE` block, registry review, and CI link at **merge commit SHA**.