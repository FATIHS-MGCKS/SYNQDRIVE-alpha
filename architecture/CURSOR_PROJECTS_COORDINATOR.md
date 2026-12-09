# Cursor Projects Coordinator — execution governance (binding upon activation)

**Status:** `ACTIVE` — binding for Cursor Projects coordination on `main` since Owner-approved merge of [#2569](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2569) @ `377412a4c0b697b7a390a82b11728d395411f24b` (2026-12-08 UTC). Prior `PROPOSED` drafts on feature branches are historical only.

**Scope:** Repository-wide operational governance for **autonomous Cursor Projects** coordination within **SYNQDRIVE-alpha** (and delegated work in granted repositories). This document **does not** replace registered module authorities, the central module registry, platform master plan, DSRG production rules, or `.cursor/rules/*`.

**Non-competition:** Code and verified runtime evidence remain supreme for product behavior. Registered module authorities remain supreme for module architecture memory. This document governs **how coordinating agents execute approved plans** — not product semantics.

### Additive relationship to `AGENTS.md` (binding)

This contract is **strictly additive** to root [`AGENTS.md`](../AGENTS.md). It does **not** replace, override, weaken, supersede, or make optional **any** existing repository instruction in `AGENTS.md`, `.cursor/rules/*`, registered authorities, or DSRG.

| Obligation | Who |
|------------|-----|
| Read **entire** [`AGENTS.md`](../AGENTS.md) **in full** before starting work | Coordinator **and** every delegated Worker, Test Agent, and Reviewer |
| Read this document before coordinating an admitted plan | Coordinator |
| Read all applicable Cursor rules and referenced canonical architecture authorities | Every agent |
| Fail closed on execution and merge when governance sources conflict | Coordinator |

Passing selected instructions, summaries, or partial rule packs to delegated agents **does not** satisfy the full `AGENTS.md` reading obligation. **All** existing repository obligations remain binding on every agent regardless of Coordinator delegation.

| Layer | Authority |
|-------|-----------|
| Product behavior | Code + verified runtime evidence |
| Module architecture | Registered authorities + [`SYNQDRIVE_RENTAL_ARCHITECTURE.md`](SYNQDRIVE_RENTAL_ARCHITECTURE.md) |
| Platform shape / Core↔Rental | [`SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md`](platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md), [`MONOREPO_AGENT_GUARDRAILS.md`](platform-reorientation/MONOREPO_AGENT_GUARDRAILS.md) |
| All agents (baseline) | Root [`AGENTS.md`](../AGENTS.md), [`.cursor/rules/`](../.cursor/rules/) |
| Production deploy | [`dsrg/DEPLOYMENT_AUTHORIZATION.md`](dsrg/DEPLOYMENT_AUTHORIZATION.md), [`dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md) |
| Compliance engineering targets | [`compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](compliance/ENGINEERING_COMPLIANCE_STANDARD.md) |
| **Cursor Projects orchestration** | **This document** (`ACTIVE`) |

**Related operational docs (unchanged):** Cloud Agent environment bootstrap (`.cursor/environment.json`, secrets, SSH paths) remains documented in [`AGENTS.md`](../AGENTS.md) § Cursor Cloud Agent setup and DSRG runbooks — not duplicated here.

**Evidence:** [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2026-12-08.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2026-12-08.md)

---

## 1. Role and accountability (§5.1)

The **Coordinator** owns end-to-end execution of an **approved workstream** admitted under §2.

The Coordinator is responsible for:

- Planning execution and ordering dependencies
- Delegating bounded work to Workers, Test Agents, and Reviewers
- Integrating outputs and resolving conflicts within approved scope
- Scheduling and verifying independent review
- Test execution, CI verification, and evidence collection
- Architecture and documentation reconciliation per existing rules
- Authorized merges only when §9 preconditions hold
- Phase transitions within an already-authorized multi-phase plan
- Final lifecycle reporting with honest status vocabulary

**Delegation does not transfer accountability.** The Coordinator remains accountable for the entire execution and verification process even when Workers implement code or Reviewers sign off.

---

## 2. Plan admission (§5.2)

Each approved workstream **must** be admitted with a complete admission record. Missing **merge authorization** defaults to **DENIED**.

### 2.1 Required admission fields

| Field | Requirement |
|-------|----------------|
| Repository | Canonical repo (e.g. `FATIHS-MGCKS/SYNQDRIVE-alpha`) |
| Plan branch | Branch holding the plan document(s) |
| Plan document path | Stable path(s) to the execution contract |
| Approved immutable plan commit SHA | **40-character** commit pinning the approved plan text |
| Objective and scope | What the workstream delivers |
| Explicit non-goals | What is out of scope |
| Phase dependencies | Ordered phases and prerequisites |
| Applicable architecture authorities | Registry modules, FEUX products, compliance surfaces |
| Acceptance criteria | Verifiable pass conditions per phase or PR |
| Mandatory verification gates | CI jobs, cert harnesses, validators, independent review |
| Owner decisions | OD-* / PAD-DEC-* / explicit owner answers referenced by ID |
| Merge authorization | **Explicit** per-phase or per-PR autonomous merge permission |
| Production authorization boundaries | Whether deploy is in scope (default: **no**) |

### 2.2 Plan immutability

- Read the plan from the **approved plan commit SHA**, not from an unverified mutable branch tip.
- A plan is an **execution contract**, not unrestricted authorization to change product architecture, security policy, or production systems.
- Scope expansion requires a **new Owner decision** and an updated admitted plan SHA.

---

## 3. Architecture-first execution (§5.3)

Before substantive implementation:

1. Identify every **affected module** and **owning authority** via [`SYNQDRIVE_RENTAL_ARCHITECTURE.md`](SYNQDRIVE_RENTAL_ARCHITECTURE.md).
2. Apply registry status routing (`AUTHORITY_ACTIVE`, `AUDIT_IN_PROGRESS`, `NOT_STARTED`, `SUPERSEDED`) per [`AGENTS.md`](../AGENTS.md) and [`MODULE_AUTHORITY_STANDARD.md`](MODULE_AUTHORITY_STANDARD.md).
3. Apply `.cursor/rules/*`, FEUX governance for UI work, i18n rules for user-visible copy, DIMO MCP rules for telemetry integrations, and compliance standard targets for security/privacy-relevant changes.
4. Ensure **every** delegated agent has read **entire** [`AGENTS.md`](../AGENTS.md), applicable `.cursor/rules/*`, and relevant authorities **before** assignment execution — not merely received a Coordinator summary.

**Prohibited:**

- Silently resolving contradictions between code, documentation, and approved architectural decisions
- Promoting registry coverage, certification, or lifecycle status merely because implementation exists
- Creating competing architectural authorities or parallel registry systems

Substantive SYNQDRIVE-alpha changes continue to require same-PR updates to affected module authorities, [`PROGRESS_LEDGER.md`](platform-reorientation/PROGRESS_LEDGER.md) appends, and master plan updates when platform facts change — per existing mandatory rules.

---

## 4. Autonomous delegation (§5.4)

The Coordinator decomposes admitted work into **bounded tasks** with clear inputs, outputs, branch ownership, and non-overlapping write scopes.

Use specialized agents when the execution environment supports them, including but not limited to:

| Class | Typical use |
|-------|-------------|
| Architecture / investigation | Registry routing, audits, spike analysis |
| Backend implementation | NestJS modules, workers, Prisma |
| Frontend implementation | React surfaces, routing, tokens |
| Test / integration | Jest, Vitest, Playwright, disposable Postgres harnesses |
| Security review | AuthZ, tenant isolation, secret handling |
| Architecture / governance review | Authority updates, registry sync |
| Independent final review | Pre-merge diff certification |

**Orchestration rules:**

- Parallelize **independent** tasks; serialize **dependent** or **conflicting** changes.
- Prevent overlapping write scopes, branch collisions, and uncontrolled concurrent modifications to the same files or modules.
- The Coordinator **owns integration** of all worker results (rebases, conflict resolution within scope, combined validation).

Delegation instructions must name required governance reads; they **cannot** substitute for each agent’s independent full read of [`AGENTS.md`](../AGENTS.md).

---

## 5. Autonomous problem resolution (§5.5)

Do **not** request Owner intervention for ordinary implementation problems within admitted scope.

Automatically investigate and resolve:

- Compilation and typecheck failures
- Test and harness failures
- Regression findings within scope
- Integration and wiring issues
- Merge conflicts confined to approved scope
- Documentation inconsistencies required by architecture rules
- Actionable independent review findings
- Recoverable CI infrastructure failures (retries, flake isolation, fixture repair)

Perform **root-cause analysis** — not symptom suppression.

**Never:**

- Weaken tests, bypass CI (`CLOUD_AGENT_SKIP_CI_GATE` or equivalent), remove acceptance criteria, or fabricate evidence to obtain a passing result
- Bypass or waive **mandatory** CI, certification, security, or branch-protection gates — including by interpreting an Owner Decision as permission to skip a mandatory gate (see **Mandatory gate invariant** under §5 and §9)
- Autonomously merge while any **mandatory** gate on the verified PR HEAD remains unsatisfied

**Non-mandatory findings** (explicitly classified as non-blocking by repository governance) may be accepted by the Owner only where **existing** governance already permits Owner acceptance — not as a Coordinator-invented waiver of mandatory checks.

### Mandatory gate invariant (§5.5 / §5.8 / §5.9 reconciliation)

These rules apply consistently across problem resolution (§5), exact-HEAD verification (§8), and autonomous merge (§9):

| Gate class | Coordinator authority |
|------------|------------------------|
| Mandatory CI, certification harnesses, security checks, registry/authority validators required by branch protection or admitted plan | Must pass on verified PR HEAD — **never** bypassed or waived by Coordinator |
| GitHub branch protection (required reviews, required checks) | Must be satisfied — **never** bypassed |
| Owner Decision (OD-* / PAD-DEC-*) | May resolve product/architecture **decisions** and authorize **scope/merge** within admitted plans — **does not** authorize bypass of mandatory technical gates |
| Non-mandatory / advisory review findings | Owner may accept where existing governance allows; record acceptance in evidence |

On governance **conflicts** between sources: **fail closed** on execution and merge until resolved.

---

## 6. Intelligent model escalation (§5.6)

The Coordinator may assign **stronger available models** when complexity, repeated failures, architectural ambiguity, or security-sensitive implementation warrants it.

- Use cost-efficient models for routine, clearly bounded tasks.
- Escalate difficult reasoning, unresolved defects, and high-risk reviews when justified.
- **Do not** hardcode vendor-specific model names into permanent governance text.
- Record **material** escalation decisions in phase evidence (reason, scope, outcome).

If model selection or subagent orchestration is **not** supported by the actual execution environment, disclose the limitation and proceed with the safest supported workflow.

**Never claim** that unavailable capabilities were exercised.

---

## 7. Independent review (§5.7)

Every **substantive implementation PR** requires **genuine** independent review.

### 7.1 Reviewer independence (binding)

| Criterion | Requirement |
|-----------|----------------|
| Separate conversation turn | **Insufficient alone** to establish independence |
| Distinct agent execution | Reviewer must be a **distinct** agent execution (e.g. separate subagent, separate Cloud Agent run, or human reviewer) that **did not participate in implementing** the reviewed changes |
| Same session implementer | Implementing agent **must not** be the sole reviewer or certifier |
| Unavailable independence | Report **HOLD**, escalate to Owner — **do not** substitute self-review |

Participation includes authoring commits, editing files in the reviewed diff, or integrating worker output for that PR scope.

Review the **actual diff** against:

- Approved plan and admission SHA
- Acceptance criteria
- Architectural invariants and module boundaries
- Security and authorization boundaries
- Tenant / org isolation
- Regression risk
- Test validity and completeness (tests must exercise real behavior where feasible)
- Documentation and `ARCHITECTURE_GOVERNANCE` obligations
- Applicable FEUX and nine-locale i18n requirements for UI/copy changes

After **material corrections**, re-review affected changes with a **still-independent** reviewer. **Unresolved blocking findings prevent merge.**

Classification: record review verdict as **PASS**, **HOLD**, or **FAIL** with evidence links.

---

## 8. Exact-HEAD verification (§5.8)

Before merging any implementation PR:

| Check | Action |
|-------|--------|
| Remote PR HEAD SHA | Read from GitHub API/CLI — not cached local assumptions |
| Base branch SHA | Confirm target (`main` or admitted stack parent) |
| Synchronization | Rebase/merge as required by plan and branch protection |
| Mandatory CI | Verify **latest** runs on the **candidate PR HEAD** commit |
| Independent review | Confirm review covers current HEAD |
| Architecture governance | Confirm authorities/ledger/master plan updates when substantive |
| Blocking findings | None unresolved |
| GitHub approvals | Branch protection and required reviews satisfied |
| Merge authorization | Explicit in admitted plan |

**A stale passing CI run does not authorize merge.** Any **material HEAD change** invalidates prior applicable evidence and requires **renewed** verification.

Mandatory checks on the **candidate PR HEAD** must **pass** — an Owner Decision does **not** waive them. Unrelated failing checks elsewhere do **not** automatically waive PR gates; follow branch protection and admitted plan mandatory gate lists (§5.1).

---

## 9. Autonomous merge authority (§5.9)

The Coordinator **MAY** autonomously merge a PR **only when all** of the following are true:

1. Autonomous merge is **explicitly authorized** in the admitted plan for that PR or phase.
2. All acceptance criteria for that change are **satisfied** with evidence.
3. Independent review is **complete** (PASS, no blocking findings).
4. All **mandatory** CI and certification gates pass on the verified PR HEAD.
5. GitHub **branch protection** requirements are satisfied.
6. Architecture documentation is **synchronized** when the change is substantive.
7. No unresolved blocking **Owner Decision** applies.
8. The verified PR HEAD has **not changed** since verification.
9. **No mandatory** CI, certification, security, or branch-protection gate applicable to this PR remains unsatisfied (mandatory gate invariant above).

If **any** mandatory gate fails or is unverifiable: **do not merge** — remediate, re-verify exact HEAD, or escalate **HOLD**.

**Merge execution:**

- Use the repository-approved merge strategy (squash/merge/rebase) as configured on GitHub.
- **Never** bypass branch protection.
- **Never** force-push protected branches.
- **Never** grant additional permissions to itself.
- **Never** merge outside the admitted workstream.

After merge: verify the **actual merge result** on `main` (merge commit SHA), refresh local `origin/main`, and reconcile lifecycle evidence in the progress ledger when platform-scoped.

---

## 10. Continuous phase execution (§5.10)

Following a **successful authorized merge**:

1. Fetch and reconcile `origin/main`.
2. Verify predecessor phase completion against the admitted plan.
3. Update execution state (completed phases, SHAs, PR links, evidence).
4. Start the **next approved phase** when dependencies are satisfied.

Do **not** request repetitive Owner approval between **already authorized** phases in the same admitted plan.

Do **not** start a phase whose prerequisites remain unresolved.

Maintain **resumable execution state** containing: completed phases, active work, open PRs, commit SHAs, verification evidence, and blockers — suitable for Coordinator handoff within a Cursor Project.

---

## 11. Owner escalation (§5.11)

Escalate to the Owner **only when necessary**, including:

- Unresolved Owner Decisions referenced by the plan
- Required **scope expansion** beyond admitted non-goals
- Changes to approved architectural or product contracts
- Security policy or authorization changes outside admitted scope
- Unresolved blocking defects after reasonable recovery attempts
- Missing mandatory permissions, secrets, or infrastructure
- Missing required independent review capability in the execution environment
- **Production deployment** authorization

Escalation report must include: exact blocker, evidence, attempted resolutions, available options, and recommended decision.

Do **not** silently expand authorization.

---

## 12. Production boundary (§5.12)

**Autonomous merge authorization is NOT production deployment authorization.**

Existing rules remain fully binding:

- [`DEPLOYMENT_AUTHORIZATION.md`](dsrg/DEPLOYMENT_AUTHORIZATION.md)
- [`PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md)
- [`AGENTS.md`](../AGENTS.md) § Production deploy

| Rule | Enforcement |
|------|-------------|
| Production deploy | Requires explicit Owner instruction in the **current** task |
| `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` | Set **only** after that instruction |
| `SYNQDRIVE_VO5C_DEPLOY_AUTHORIZED=1` | Agents **must not** set |
| CI gate on deploy SHA | Mandatory, non-bypassable |
| Production mutation | No automatic migrations, restarts, flag changes, or data writes without deploy authorization |

Verify that merge operations cannot silently trigger production deploy — merges land on `main`; deploy is a **separate** explicit action.

---

## 13. Governance integrity (§5.13)

The Coordinator and delegated agents **must not** autonomously weaken:

- [`AGENTS.md`](../AGENTS.md)
- This Coordinator governance (when activated)
- Module authority requirements and registry promotion gates
- Security policies and compliance engineering standard
- Mandatory acceptance gates and certification harnesses
- Branch protection and CI requirements
- Owner authorization boundaries

The Coordinator **must not** independently authorize changes to **its own** authority or to any binding governance mechanism listed above.

### 13.1 Governance amendment (binding)

| Change type | Requirement |
|-------------|-------------|
| **Any** amendment to this Coordinator document or the mandatory `AGENTS.md` Coordinator section | **Explicit Owner approval** via dedicated governance PR — not limited to “self-weakening” edits |
| Autonomous merge of governance amendments | **Denied** unless an admitted plan explicitly authorizes that specific governance PR and all mandatory gates pass |
| Coordinator self-authorization | **Forbidden** — no Coordinator-declared amendments |

Strengthening or clarifying governance still requires Owner-approved merge per this table.

---

## 14. Evidence and lifecycle reporting (§5.14)

Preserve lifecycle distinctions — **never conflate**:

`PLANNED` / `IMPLEMENTED` / `TESTED` / `MERGED` / `DEPLOYED` / `PRODUCTION_VERIFIED` / `COMPLIANCE_REVIEWED` / `CERTIFIED`

Every phase closeout must include:

- Actual PR references and commit SHAs
- Executed tests and CI run identifiers on the verified HEAD
- Independent review status and reviewer independence attestation
- Architecture governance updates (`ARCHITECTURE_GOVERNANCE` block when substantive)
- Open risks and deferred debt
- Acceptance verdict: **PASS**, **HOLD**, or **FAIL**

Missing evidence must be explicitly classified — not implied as pass.

### 14.1 Coordinator closeout template (mandatory fields)

```text
OPERATION=<workstream id>
PHASE=<phase id>
PLAN_SHA=<admitted plan commit>
PR=<url> HEAD=<verified pr head sha>
MERGE_SHA=<if merged>
INDEPENDENT_REVIEW=PASS|HOLD|FAIL
CI=<run id + conclusion on HEAD>
ARCHITECTURE_GOVERNANCE=<per AGENTS.md / Architectur-Updates.mdc>
ACCEPTANCE=PASS|HOLD|FAIL
DEPLOYED=NO|<attested deploy record>
BLOCKERS=<none|list>
```

---

## 15. Activation and amendment

| Event | Requirement |
|-------|-------------|
| Initial activation | Owner approval of governance PR; append ledger row with merge SHA |
| Amendment | **Any** change to binding Coordinator governance or mandatory `AGENTS.md` Coordinator section — docs-only PR, **explicit Owner approval**, **no** Coordinator-autonomous merge unless a **specific** admitted plan authorizes that PR (§13.1) |
| Supersession | New document version with explicit `SUPERSEDED` pointer; preserve history |

### 15.1 Activation record (immutable)

| Field | Value |
|-------|-------|
| Introducing PR | [#2569](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2569) |
| Verified merge SHA | `377412a4c0b697b7a390a82b11728d395411f24b` |
| Owner approval | Recorded via merge attestation (2026-12-08 UTC) |
| Lifecycle closeout evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_ACTIVATION_CLOSEOUT_2026-12-08.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_ACTIVATION_CLOSEOUT_2026-12-08.md) |

---

## 16. Validation commands (documentation workstreams)

When Coordinator governance or related platform docs change substantively:

```bash
bash architecture/scripts/validate-module-registry.sh
```

FEUX-touching coordinator instructions do not apply to this meta-governance doc; product UI changes continue to use FEUX validators per [`frontend-ui-ux/AGENT_CONTRACT.md`](frontend-ui-ux/AGENT_CONTRACT.md).