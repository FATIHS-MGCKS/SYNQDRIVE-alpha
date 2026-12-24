# Cursor Projects Coordinator — execution governance (binding upon activation)

**Status:** `ACTIVE` (V1) — binding for Cursor Projects coordination on `main` since Owner-approved merge of [#2569](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2569) @ `377412a4c0b697b7a390a82b11728d395411f24b` (2026-12-08 UTC). Prior `PROPOSED` drafts on feature branches are historical only.

**Amendment V1.1:** `ACTIVE` — sections **§17–§23** (§5.15–§5.21) are **binding** on `main` since Owner-approved merge of [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) @ `dbe573fb31bca03c701ed3fd53205ac3270a551f` (2026-12-11 UTC). Prior `PROPOSED` text on feature branches and frozen ledger rows are historical only.

**Amendment V1.3 (model policy):** `ACTIVE` — **§6**, **§7.2**, and **§22.3** model selection policy are **binding** on `main` since Owner-approved merge of [#2802](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2802) @ `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` (2026-12-18 UTC). Distinct from V1.2 §24–§29. Evidence: [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md).

**Amendment V1.4 (review integrity):** `ACTIVE` — **§30** (§5.28) is **binding** on `main` since Owner-approved merge of [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) @ `c772467220a2de1ebd4ef593a19ee8170c96d72f` (2026-12-24T16:08:44Z). Lifecycle reconciliation: **§15.5** + [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md). Amendment evidence: [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md).

**Amendment V1.5 (scope companion handling):** `ACTIVE` — **§31** (§5.29) and scope companions **§34–§36** are **binding** on `main` since the same Owner merge ([#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) @ `c772467220a2de1ebd4ef593a19ee8170c96d72f`). Lifecycle reconciliation: **§15.6** + the V1.4/V1.5 activation closeout evidence above.

**Amendment V1.2:** `ACTIVE` — sections **§24–§29** (§5.22–§5.27) are **binding** on `main` since Owner-approved merge of [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691) @ `ba664ba2a16c425e5449fdf3113763b40d57ec4b` (2026-12-14T04:08:31Z). Lifecycle reconciliation: **§15.3** + [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2_ACTIVATION_CLOSEOUT_2026-12-14.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2_ACTIVATION_CLOSEOUT_2026-12-14.md). Source integration (historical): [`platform-reorientation/COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md`](platform-reorientation/COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md).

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
| Operation / workstream identifier | Stable id (e.g. `SYNQDRIVE_*`) for cross-workstream discovery |
| Declared write scope | Path globs, modules, registry surfaces, migrations, ledger rows — **exclusive** where stated |
| Declared read-only dependencies | Other workstreams / contracts this stream consumes without mutating |
| Producer / consumer handoffs | Shared contracts, admission SHAs, or PR merge SHAs other streams must wait for |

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
- When **V1.1 is ACTIVE**, apply §19 for concurrent workstreams; never mutate another admitted stream’s authorized write scope.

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

## 6. Model selection and bounded escalation (§5.6)

**Binding when Amendment V1.3 (model policy) is ACTIVE** on `main` (header + §15.4). This text **explicitly supersedes** prior §5.6 “intelligent model escalation” wording on `main` that discouraged hardcoded model names.

### 6.1 Default model (mandatory)

| Agent class | Default model slug | Applies to |
|-------------|-------------------|------------|
| Coordinator | `composer-2.5` | Routine coordination, integration, evidence, mechanical recovery |
| Worker (implementation) | `composer-2.5` | Backend, frontend, docs-in-scope, harness repair |
| Test Agent | `composer-2.5` | Jest/Vitest/Playwright, CI diagnosis within scope |
| Architecture / investigation Worker | `composer-2.5` | Unless §6.2 escalation applies |
| Reviewer (AI) | **Not** Composer default — use §7.2 | Independent review only |

The Coordinator **must** pin **Composer 2.5** for its own routine turns and for **every new** delegated Worker and Test Agent unless §6.2 escalation applies.

**Hard boundaries (model usage):**

- **Included Cursor Build subscription** usage only — allowed catalog slugs `composer-2.5`, `cursor-grok-4.7-*` per Owner policy; **no** external paid model APIs.
- **No** automatic paid-model fallback.
- **ZERO_ADDITIONAL_COST** beyond the Owner’s existing subscription.

If Composer 2.5 is **unavailable**: **HOLD**, record the platform error, escalate to Owner — **Grok 4.7 is not** a default substitute for missing Composer 2.5.

### 6.2 Bounded escalation to Grok 4.7

Escalate **implementation or coordination** (Coordinator turn or a **new** delegated Worker) to **Grok 4.7** (`cursor-grok-4.7-*` per platform catalog) **only** for:

| Trigger | Examples |
|---------|----------|
| Complex or unresolved technical defects | Root cause unknown after bounded investigation |
| Repeated unsuccessful recovery attempts | Same blocker after documented retries per §5.5 / §21 |
| Architectural ambiguity | Conflicting authorities, unclear ownership, unsafe inference |
| Complex merge conflicts | Cross-module conflicts outside trivial hunks |
| Security-sensitive reasoning | AuthZ, tenant isolation, secret/credential paths |
| Unexpected Coordinator or execution stalls | `UNEXPECTED_STALL` (§17.3) where model-level intervention is justified |

**Escalation discipline:**

- Assign each escalation target a **stable `blocker_id`** (short slug + date, recorded in evidence). **One** Grok 4.7 escalation per `blocker_id`.
- A **second** Grok escalation for the same `blocker_id` requires **Owner authorization** or a **new** `blocker_id` with materially new evidence (new CI run, new mergeability state, new defect class) — not mere log churn.
- After failed escalation: **HOLD** or §11 Owner escalation — **no** repeated Grok loops on the same id.
- Record: **actual model slug** (mandatory when claiming escalation ran), **`blocker_id`**, reason, outcome, remaining blockers. No verified slug → do not claim the model ran.
- Escalation **does not** waive mandatory CI, review, merge gates, or §7 independence rules.

**Security-sensitive implementation** (AuthZ, tenant isolation, secrets/credentials handling): **must** either escalate implementation to Grok 4.7 per §6.2 or remain on Composer 2.5 **only** when compensating **Grok 4.7** §7.2 review will run on the resulting PR HEAD before merge.

**Never claim** Grok 4.7 (or any model) ran without verifiable platform evidence (agent model field, run transcript, or subagent `model` pin).

If Grok 4.7 is **unavailable**: **HOLD** and escalate to Owner — do not bypass escalation requirements with an unverified substitute.

---

## 7. Independent review (§5.7)

Every **substantive implementation PR** requires **genuine** independent review.

**§7.2 binds when Amendment V1.3 (model policy) is ACTIVE** on `main` (header + §15.4).

### 7.1 Reviewer independence (binding)

| Criterion | Requirement |
|-----------|----------------|
| Separate conversation turn | **Insufficient alone** to establish independence |
| Distinct agent execution | Reviewer must be a **distinct** agent execution (e.g. separate subagent, separate Cloud Agent run, or human reviewer) that **did not participate in implementing** the reviewed changes |
| Same session implementer | Implementing agent **must not** be the sole reviewer or certifier |
| Model switch in same session | Changing models within the **same** implementing agent session **does not** establish independence |
| Coordinator-briefed reviewer subagent | Reviewer execution **must not** be spawned by the implementing Coordinator with implementer-authored verdict language; prefer a **separate Cloud Agent run** for governance/security certification PRs |
| Unavailable independence | Report **HOLD**, escalate to Owner — **do not** substitute self-review |

Participation includes authoring commits, editing files in the reviewed diff, or integrating worker output for that PR scope.

### 7.2 AI independent review model (binding when V1.3 model policy ACTIVE)

For **every AI-based review required by §7** after V1.3 is ACTIVE on `main` (technical, security, architecture, adversarial/counter-audit, final certification, and governance amendments), including ordinary substantive-PR review when performed by an AI reviewer:

| Requirement | Value |
|-------------|--------|
| Reviewer model | **Grok 4.7** — pin `cursor-grok-4.7-high` or another `cursor-grok-4.7-*` catalog slug on a **distinct** reviewer agent |
| Reviewer identity | Reviewer agent id / run **≠** implementer agent id; reviewer did not author the reviewed diff |
| Verification | Record **actual** reviewer model slug from platform evidence; **never** claim Grok 4.7 without verification |
| Human reviewer | **Owner** (or human explicitly named in an Owner Decision / admitted plan) **only** — Coordinator may not designate ad-hoc humans |
| Unavailable Grok 4.7 or distinct reviewer | **HOLD** — escalate to Owner; **preserve** existing mandatory review and certification requirements — no waiver |
| Effective time | From V1.3 merge SHA on `main`: **any newly launched** AI review must satisfy this section **immediately** (§22.3 does not defer §7.2 for new reviews) |

**Grandfathering:** Independent review evidence **completed before** V1.3 merge time on `main`, on PR HEAD SHAs that were **certified/verified before** that merge and **unchanged since**, remains valid — do not re-run solely because V1.3 merged.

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

When **Amendment V1.4 is ACTIVE**, apply **§30** for review evidence integrity on every substantive PR (including governance amendments).

---

## 8. Exact-HEAD verification (§5.8)

Before merging any implementation PR:

| Check | Action |
|-------|--------|
| Remote PR HEAD SHA | Read from GitHub API/CLI — not cached local assumptions |
| Base branch SHA | Confirm target (`main` or admitted stack parent) |
| Synchronization | Rebase/merge as required by plan and branch protection |
| PR mergeability | Read GitHub mergeability / `mergeable_state` — when **V1.1 is ACTIVE**, follow §18 (stale green CI on an unmergeable HEAD **does not** authorize merge) |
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

When **V1.1 is ACTIVE**, checkpoints must additionally satisfy §17 (liveness) and §21 (recovery/resumption).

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
- Model policy (when V1.3 ACTIVE): default model, any §6.2 escalation, reviewer model slug for AI reviews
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
REVIEWED_HEAD_SHA=<40-char pr head covered by review>
REVIEWER_AGENT_ID=<distinct id or HUMAN_OWNER — never N/A when review is merge gate>
EXACT_HEAD_ATTESTATION_URI=<repo evidence path | GitHub review/comment URL | Project store path — not PR body alone per §30.7>
IMPLEMENTER_AGENT_ID=<authoring execution id>
REMEDIATION_AGENT_ID=<if distinct remedial execution>
SUPERVISOR_ACK=<Coordinator attestation id + timestamp per §33.M>
REVIEWER_MODEL=<slug or HUMAN_OWNER|N/A>
REVIEW_INTEGRITY=<PASS|HOLD|FAIL per §30 when V1.4 ACTIVE>
DEFAULT_MODEL=<composer-2.5|escalated-grok-4.7|HOLD>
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

### 15.2 Amendment V1.1 record (immutable upon merge)

| Field | Value |
|-------|-------|
| Amendment PR | [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) |
| Verified merge SHA | `dbe573fb31bca03c701ed3fd53205ac3270a551f` |
| Owner approval | Recorded via merge attestation (2026-12-11 UTC) |
| Lifecycle | **ACTIVE** — §17–§23 binding on `main` |
| Evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_2026-12-11.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_2026-12-11.md) |
| Activation closeout evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md) |
| Incident driver | HM [#2594](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2594) / [#2595](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2595) stale-HEAD / mergeability stall (~24h) |

### 15.3 Amendment V1.2 record (immutable upon merge)

| Field | Value |
|-------|-------|
| Amendment PR | [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691) |
| Verified merge SHA | `ba664ba2a16c425e5449fdf3113763b40d57ec4b` |
| Certified PR HEAD | `195887b15927034e7300b17b8f1c7eb672fda385` |
| Owner approval | Recorded via merge attestation (2026-12-14T04:08:31Z UTC) |
| Lifecycle | **ACTIVE** — §24–§29 binding on `main` **in addition to** V1.1 |
| Predecessor | MOI retirement [#2686](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2686) @ `8d2b8c35ea72655027d5fa0b535abf8056d73de5` |
| Preparation evidence | [`platform-reorientation/evidence/COORDINATOR_V1_2_ACTIVATION_PREPARATION_2026-12-14.md`](platform-reorientation/evidence/COORDINATOR_V1_2_ACTIVATION_PREPARATION_2026-12-14.md) |
| Owner credential retirement attestation | [`platform-reorientation/evidence/MOI_OWNER_CREDENTIAL_RETIREMENT_ATTESTATION_2026-12-14.md`](platform-reorientation/evidence/MOI_OWNER_CREDENTIAL_RETIREMENT_ATTESTATION_2026-12-14.md) (**Owner-attested** — not agent API-verified) |
| Activation closeout evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2_ACTIVATION_CLOSEOUT_2026-12-14.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_2_ACTIVATION_CLOSEOUT_2026-12-14.md) |
| Activation PR merge policy | Autonomous Coordinator merge **DENIED** for #2691 (§13.1); Owner merged 2026-12-14 |
| Non-goals (inherited) | No MOI merge controller, App executor, admission queue, exclusive ruleset, or replacement for GitHub merge |

### 15.4 Amendment V1.3 (model policy) record (immutable upon merge)

| Field | Value |
|-------|-------|
| Amendment PR | [#2802](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2802) |
| Verified merge SHA | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| Owner approval | Recorded via merge attestation (2026-12-18 UTC) |
| Lifecycle | **ACTIVE** — §6 + §7.2 + §22.3 binding on `main` |
| Distinct from | **V1.2** §24–§29 |
| Autonomous merge | **Denied** (§13.1) |
| Evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md) |
| Hard boundaries | **ZERO_ADDITIONAL_COST**; included Build subscription only; **no** MOI reactivation; **MCE V1.0–V1.3** preserved |
| Activation closeout evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md) (V1.4/V1.5 lifecycle; substance #2910) |

### 15.5 Amendment V1.4 (review integrity) record (immutable upon merge)

| Field | Value |
|-------|-------|
| Amendment PR | [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) |
| Verified merge SHA | `c772467220a2de1ebd4ef593a19ee8170c96d72f` |
| Certified PR HEAD | `70954964174dbf627d0e149703cda6100cf8eae0` |
| Owner approval | Recorded via merge attestation (2026-12-24T16:08:44Z UTC) |
| Lifecycle | **ACTIVE** — §30 binding on `main` **in addition to** V1.1–V1.3 |
| Amendment scope | §30 review attestation fields, verdict consistency, `REVIEW_INTEGRITY_RECORD` pattern, §14.1 extensions |
| Incident driver | PRS Acquisition Center merges [#2890](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2890)–[#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909); exemplar [#2903](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2903) / [`P3_U006_REVIEW_INTEGRITY_RECORD.md`](../prospects/evidence/P3_U006_REVIEW_INTEGRITY_RECORD.md) |
| Preparation evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md) |
| Activation closeout evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md) |
| Activation PR merge policy | Autonomous Coordinator merge **DENIED** for #2910 (§13.1); Owner merged 2026-12-24 |
| Hard boundaries | **No** CI workflow changes; **no** MOI reactivation; **MCE V1.0–V1.3** preserved |

### 15.6 Amendment V1.5 (scope companion handling) record (immutable upon merge)

| Field | Value |
|-------|-------|
| Amendment PR | [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) |
| Verified merge SHA | `c772467220a2de1ebd4ef593a19ee8170c96d72f` |
| Certified PR HEAD | `70954964174dbf627d0e149703cda6100cf8eae0` |
| Owner approval | Recorded via merge attestation (2026-12-24T16:08:44Z UTC) |
| Lifecycle | **ACTIVE** — §31 + §34–§36 binding on `main` **in addition to** V1.4 |
| Amendment scope | §31 unit vs companion scope; extends §25 write-scope manifest with `companion_scope_globs` |
| Autonomous merge | **Denied** (§13.1) |
| Hard boundaries | Same as §15.5 |
| Evidence | Same amendment + activation closeout files as §15.5 |

---

## 16. Validation commands (documentation workstreams)

When Coordinator governance or related platform docs change substantively:

```bash
bash architecture/scripts/validate-module-registry.sh
bash architecture/scripts/coordinator/validate-coordinator-governance.sh --regression --report
```

Default `validate-coordinator-governance.sh` runs document checks **and** full regression with human + JSON report (§30.11).

FEUX-touching coordinator instructions do not apply to this meta-governance doc; product UI changes continue to use FEUX validators per [`frontend-ui-ux/AGENT_CONTRACT.md`](frontend-ui-ux/AGENT_CONTRACT.md).

---

## 17. Workstream liveness (§5.15) — V1.1

**Binding when Amendment V1.1 is ACTIVE** (see header). Strengthens §5.10 and §8; **does not** relax mandatory CI, review, or merge gates.

### 17.1 Execution state inventory

The Coordinator **must** maintain a live inventory for each admitted workstream under its control:

| Dimension | Requirement |
|-----------|-------------|
| Active tasks / workers | Delegated assignments, branches, expected outputs |
| Open PRs | Number, URL, remote HEAD SHA, base SHA, mergeability state |
| CI | Latest run ids and conclusions on **current** PR HEAD — not historical green on superseded SHAs |
| Dependencies | Producer merges, admission SHAs, cross-stream contracts |
| Blockers | Classified per §17.3 |
| Last meaningful progress | Timestamp + evidence (commit, CI, review, merge, or documented recovery action) |

Cached conversation summaries, prior-turn claims, or local git state **alone** **do not** satisfy liveness — re-read **GitHub** (API/CLI) and `git fetch origin` before merge-adjacent decisions.

### 17.2 Liveness checks and intervals

Use **event-driven** checks first (supported `cursor-subscriptions` for CI/PR where available), then **bounded** polling:

| Situation | Minimum action |
|-----------|------------------|
| PR open / updated | Refresh mergeability + CI on remote HEAD |
| Waiting on CI | Subscribe or poll until terminal; on success, still verify mergeability before merge authorization |
| `main` advanced | Assess whether rebase/merge with `origin/main` is required (§18) |
| Phase idle > capability threshold | Investigate stall (§17.3) — do not spin tight loops |

**Capability-aware defaults** (adjust down when subscriptions/timers unavailable; never exceed busy-wait):

- Active implementation: progress expected every Coordinator turn.
- CI wait: end turn with subscription when supported; otherwise poll at **≥ 60s** backoff up to **5m** between identical states.
- Mergeability `BEHIND` / `DIRTY` / `CONFLICTING` / `UNKNOWN`: treat as **recoverable blocker** — begin §18 immediately, not as “wait for Owner.”
- Declared Owner HOLD: no autonomous recovery beyond evidence collection until Owner clears.

Avoid unnecessary model use: batch GitHub reads; do not re-delegate duplicate investigations.

### 17.3 Stall classification

| Class | Meaning | Coordinator action |
|-------|---------|-------------------|
| `ACTIVE_EXECUTION` | Implementation/review in progress | Continue |
| `CI_WAIT` | Mandatory CI not terminal on current HEAD | Wait with subscription/poll; remediate failures |
| `DEPENDENCY_WAIT` | Producer PR/SHA not merged | Track producer; do not mutate consumer scope |
| `RECOVERABLE_BLOCKER` | Merge conflict, behind `main`, flaky CI, harness fix in scope | §5.5 + §18 + §21 |
| `OWNER_HOLD` | Explicit Owner decision or merge forbidden | Escalate only; no scope expansion |
| `UNEXPECTED_STALL` | No progress across multiple intervals despite recoverable-looking state | Root-cause: mergeability neglected, agent idle, missing subscription — remediate per §21; escalate if unresolved |
| `CI_QUEUE_STALL` | **V1.2** — Mandatory CI jobs queued beyond capability threshold on current HEAD while merge waits | Document stall; continue bounded poll/subscribe; do not merge; classify as `CI_WAIT` + evidence timestamp (**binding when §15.3 active**) |
| `DOCS_ONLY_FAST_PATH` | **V1.2** — Admitted plan scope is documentation-only and path filters limit heavy product CI | Still require exact-HEAD results on emitted checks; **never** claim full deploy matrix if checks were skipped (**binding when §15.3 active**) |

**Incident pattern (HM §15.2):** Passing CI on a HEAD that is **not mergeable** into `main` is `RECOVERABLE_BLOCKER`, not completion.

---

## 18. Automatic merge conflict recovery (§5.16) — V1.1

**Binding when V1.1 is ACTIVE.**

### 18.1 When to check mergeability

Check GitHub mergeability (and local `git merge-tree` / test merge when needed) at minimum:

- PR creation and every push to the PR branch
- Before ending a turn while a PR waits on merge
- After detecting `origin/main` advancement relevant to the PR base
- **Immediately before** merge execution (§20)
- **Before pushing** a certification candidate: `node architecture/scripts/mce/mce-certification-preflight.mjs` (MCE V1.3 — non-mutating; detects `VERIFIED_CONFLICT` before remote CI)

During existing CI status polls, also classify mergeability vs current `origin/main` via `architecture/scripts/mce/mce-mergeability.mjs` / `mce-cancel-obsolete-ci.mjs` (`coordinatorCiMonitor`). States: `MERGEABLE`, `VERIFIED_CONFLICT`, `UNKNOWN`, `UNRELATED_MAIN_ADVANCEMENT` — never treat `UNKNOWN` or unrelated main advance as conflict. If certification-invalidating recovery replaces HEAD, cancel only **queued/in_progress** runs for the **obsolete HEAD** on the **owned PR** (`MCE_CI_CANCEL_AUTHORIZED=1`); record `CANCELLED_OBSOLETE` (never PASS). Playbook: [`MCE_V1_3_EARLY_CONFLICT_DETECTION_PLAYBOOK.md`](platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_V1_3_EARLY_CONFLICT_DETECTION_PLAYBOOK.md).

### 18.2 Automatic investigation triggers

| GitHub signal | Treatment |
|---------------|-----------|
| `mergeable: false`, `CONFLICTING`, `DIRTY` | Autonomous recovery required in scope |
| `BEHIND` | Reconcile with latest `origin/main` **only** when mergeability/branch protection requires it — **not** for unrelated `main` advancement while still mergeable (§18.4 certification HEAD freeze) |
| `UNKNOWN` | Refresh PR metadata; fetch `main`; retry after short backoff — do not merge blind |
| `clean` + mergeable | Still require exact-HEAD CI + review (§8); do **not** invalidate certification HEAD without reason (§18.4) |

### 18.3 Recovery procedure

1. `git fetch origin main` and read PR `base.sha` / `head.sha` from GitHub.
2. Identify conflicting paths; constrain resolution to **admitted write scope** + integration necessities.
3. Merge or rebase onto current `origin/main` as authorized by plan (preserve other workstreams’ merged history on `main`).
4. Preserve architecture authorities, append-only ledger/evidence — **no** silent deletion of frozen rows.
5. Push renewed HEAD; **invalidate** prior CI/review on old SHA.
6. Renew mandatory exact-HEAD CI and **independent** review on the new HEAD (§7, §8).
7. **Never** merge on stale passing CI.

### 18.4 Rebase discipline and certification HEAD freeze (MCE V1.1)

- Rebase/merge with `main` when required for mergeability or branch protection — **not** on every unrelated `main` commit when GitHub still reports mergeable and branch protection allows merge.
- Avoid rebase churn that repeatedly invalidates CI without advancing merge readiness.

**Certification HEAD freeze (binding on Coordinator-certified PRs):**

0. **Sequence:** complete implementation → renew **independent** technical + security reviews on candidate SHA → **then freeze** certification HEAD → run final exact-HEAD mandatory CI once on that frozen SHA → merge promptly when green (no cosmetic commits after freeze).
1. After independent review attests SHA `H`, treat `H` as the **certification HEAD** until merge or explicit invalidation (final CI runs against `H`).
2. **Forbidden without logged reason:** cosmetic-only commits, status-line edits, README nudges, or branch updates merely because `main` advanced while GitHub still reports the PR mergeable and branch protection does not require update.
3. **Allowed certification-invalidating updates only for:** verified merge conflicts with admitted scope, relevant dependency/security fixes on the hot path, material defects found in review or CI, or mandatory branch-protection / required-check updates documented on the PR.
4. Every new HEAD that invalidates prior certification **must** record in the PR discussion or evidence note: prior SHA, new SHA, category from (3), and whether independent review must renew.
5. Once exact-HEAD gates return green on the final SHA, **merge promptly** — do not leave certified HEADs idle across unrelated `main` churn.

Playbook companion (non-authoritative detail): [`architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_V1_1_CERTIFICATION_FREEZE_PLAYBOOK.md`](platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_V1_1_CERTIFICATION_FREEZE_PLAYBOOK.md).

---

## 19. Cross-workstream coordination (§5.17) — V1.1

**Binding when V1.1 is ACTIVE.**

### 19.1 Discovery

Coordinators **must** discover concurrent admitted workstreams by:

- `OPERATION` / admission identifiers in plans and open PR descriptions
- Overlapping branches and open PRs against `main`
- Shared hot paths: `architecture/**` authorities, `PROGRESS_LEDGER.md`, `prisma/migrations/**`, shared contracts, `SYNQDRIVE_RENTAL_ARCHITECTURE.md` registry sections

Use existing repository structures — **no** parallel coordinator registries or competing authority roots.

### 19.2 Write-scope conflicts

| Overlap type | Rule |
|--------------|------|
| Same file / module authority | Serialize writes; integrate or rebase before either merges |
| Ledger append-only rows | Both may append; **never** rewrite frozen rows in place |
| Migrations / shared schema | Serialize; consumer waits for producer merge + documented SHA |
| Independent paths | Parallel execution allowed |

Never revert, expand, or modify another workstream’s **admitted** scope without that stream’s Owner admission update.

### 19.3 Producer / consumer handoffs

Consumers **must** record dependency on producer PR URL + merge SHA (or admitted contract SHA). Before consumer merge, verify producer attestation on `main` via GitHub — not agent memory.

---

## 20. Concurrent merge safety (§5.18) — V1.1

**Binding when V1.1 is ACTIVE.** Supplements §8–§9; mandatory gates unchanged.

Immediately before merge:

1. Re-read remote PR HEAD SHA; abort if changed since verification window.
2. Confirm `mergeable` / required `mergeable_state` allows merge.
3. Confirm mandatory CI **success on that SHA** and independent review covers that SHA.
4. Confirm merge authorization in admitted plan still applies.
5. Execute merge via GitHub; **never** bypass branch protection or force-push protected refs.
6. Read back merge result (`merge_commit_sha`); `git fetch origin main`.
7. If `main` advanced concurrently causing a **race**, do not retry-merge blindly — re-verify PR state; renew CI if HEAD moved.

Expected-HEAD safeguards (compare verified SHA to live PR head) are **mandatory** when the execution environment supports them.

---

## 21. Automatic recovery and resumption (§5.19) — V1.1

**Binding when V1.1 is ACTIVE.** Extends §5.5 and §10.

- Recover ordinary implementation, CI, mergeability, and integration blockers **within admitted scope** without Owner prompts.
- Maintain **checkpoints**: last known good SHA, open PRs, blocker class (§17.3), next authorized action.
- After blocker clearance, **resume the next authorized action in the same workstream** — do not stop at “CI green” if mergeability or merge authorization remains outstanding.
- Use bounded retries with exponential backoff; at most **one** Grok 4.7 escalation per `blocker_id` per §6.2 — then HOLD or Owner escalation.
- Escalate to Owner only for §11 cases or genuinely unrecoverable blockers after documented attempts.
- **Never** silently abandon an admitted workstream — record `HOLD` with evidence instead.

---

## 22. Governance refresh and adoption (§5.20) — V1.1

**Binding when V1.1 is ACTIVE.**

### 22.1 Refresh points

Re-read **entire** [`AGENTS.md`](../AGENTS.md), this document (ACTIVE sections + newly merged amendments), and applicable `.cursor/rules/*` at:

- Coordinator session resumption / handoff
- Phase transitions
- Post-recovery checkpoints (§21)
- Immediately before merge (§20)

On conflict with admitted plan text: **fail closed** until Owner resolves — immutable plan SHA remains the product contract.

### 22.2 Adopting V1.1 on already-running workstreams

When V1.1 merges, each **active** admitted Cursor Project **must** before the next merge or phase closeout:

1. Refresh governance per §22.1.
2. Update resumable state inventory (§17.1) including mergeability on every open PR.
3. Open **no** scope expansion — apply liveness/recovery obligations only.
4. Record adoption in phase evidence: `GOVERNANCE_REFRESH=V1.1` + timestamp + open PR list.

Existing admitted plan SHAs and Owner decisions remain immutable.

### 22.3 Adopting V1.3 model policy on active workstreams

When Amendment V1.3 (model policy) merges:

| Rule | Requirement |
|------|-------------|
| §7.2 for new AI reviews | **Immediate** from V1.3 merge on `main` (see §7.2) |
| Composer default / evidence token | At the **next** §22.1 checkpoint (non-exhaustive list: session resumption/handoff, phase transition, post-recovery checkpoint, immediately before next merge) |

At that checkpoint each **active** admitted Cursor Project **must**:

1. Apply **Composer 2.5** default and §6.2 rules to **new** Coordinator turns and **new** delegated Workers/Test Agents.
2. Record `GOVERNANCE_REFRESH=V1.3_MODEL_POLICY` + timestamp.
3. **Preserve** grandfathered review evidence per §7.2 — do not invalidate CI or re-open completed phases solely for adoption.
4. **Do not** restart workstreams, reopen completed phases, invalidate CI solely for adoption, or amend admitted implementation plan SHAs.

**MCE V1.0–V1.3** (merge-ci-efficiency playbooks and scripts) remains **unchanged** by this amendment.

---

## 23. Runtime capability and enforcement gaps (§5.21) — V1.1

**Binding when V1.1 is ACTIVE** for honesty requirements; technical enforcement proposal is **non-binding** until separately admitted.

### 23.1 Verified Cursor Cloud Agent capabilities

| Capability | Supported (verified) | Limitation |
|------------|---------------------|------------|
| GitHub read (PR, checks, mergeability) | Yes (API/CLI tools) | Must be invoked — not automatic while idle |
| `cursor-subscriptions` CI/PR/timer wake | Yes, **during an agent conversation** with active subscription | Subscriptions **expire**; no guaranteed wake after expiry |
| Persistent polling while agent fully inactive | **Not supported** | No background Coordinator process in-repo |
| Autonomous wake without external event | **Not reliably supported** | Requires Owner message, timer subscription, or platform follow-up |

**Never claim** persistent 24/7 liveness enforcement when the Coordinator turn is not running.

### 23.2 Operational pattern (mandatory when capable)

Prefer: **subscribe → end turn → act on notification → re-read GitHub truth** over long in-turn sleep loops.

When subscriptions unavailable or expired: bounded polling before end-turn; leave documented `HOLD` + checkpoint if no wake path remains.

### 23.3 Residual enforcement gap (proposal only — not in this amendment)

Full stale-mergeability prevention across **inactive** agents may require a **separately Owner-admitted** technical mechanism, e.g.:

- Repository **liveness watchdog** (scheduled workflow or external orchestrator) that opens/refreshes Coordinator tasks when open admitted PRs are `BEHIND`/`CONFLICTING` with green stale CI, or
- Owner-triggered Cursor Project follow-ups on a defined cadence.

This governance PR **does not** implement watchdog workflows, GitHub Actions changes, or new services (see hard boundaries in amendment evidence).

---

## 24. PR liveness cadence (§5.22) — V1.2

**Binding when Amendment V1.2 is ACTIVE** (§15.3). Clarifies §17.2 and §23; **does not** promise 24/7 autonomous wake.

| Mode | Coordinator obligation |
|------|------------------------|
| Subscriptions available | Prefer `cursor-subscriptions` for CI/PR → end turn → act on notification → re-fetch GitHub truth |
| Subscriptions unavailable/expired | Bounded polling per §17.2; document `HOLD` + checkpoint if no wake path |
| Honest ceiling | State explicitly when the Coordinator turn is not running — no implied background merge policing |

## 25. Write-scope manifest (§5.23) — V1.2

**Binding when V1.2 is ACTIVE.**

Admitted plans **may** include optional YAML frontmatter:

```yaml
coordinator:
  write_scope_globs:
    - 'architecture/some-module/**'
    - 'backend/src/modules/foo/**'
```

| Rule | Enforcement |
|------|-------------|
| Foreign-path edits | Fail review gate / independent review **REJECT** unless admission amended |
| Absent manifest | Legacy plans: infer scope from admission text only (no automatic expansion) |

When **Amendment V1.5 is ACTIVE**, also apply **§31** for mandatory same-PR companions (authorities, registry, ledger append, module evidence) — companions are **not** automatic unit-scope expansion when classified per §31.

## 26. Decentralized ledger milestone events (§5.24) — V1.2

**Binding when V1.2 is ACTIVE.**

- Workstreams **may** append MOI-format ledger fragments for merge/deploy/governance milestones per [`merge-orchestration-infrastructure/LEDGER_FRAGMENT_INCREMENTAL_ROLLOUT.md`](merge-orchestration-infrastructure/LEDGER_FRAGMENT_INCREMENTAL_ROLLOUT.md).
- **Not** coupled to merge admission, MOI controller, or `main` push automation.
- Fragment PRs must pass `moi-ledger-validate` / render dry-run when touched.

## 27. Exact-HEAD CI attestation block (§5.25) — V1.2

**Binding when V1.2 is ACTIVE.** Standardizes §8 reporting; **excludes** MOI integration candidate SHA (runtime retired).

Phase closeout and merge-ready reports **should** include:

| Field | Source |
|-------|--------|
| `head_sha` | GitHub PR head |
| `ci_gate` | Named gate conclusion on **that** SHA (e.g. `CI gate (Master Dashboard certification)`) |
| `mergeable` / `mergeable_state` | GitHub PR API |
| `mandatory_checks_summary` | Pass/fail/pending per admitted plan list |

## 28. Concurrent workstream declaration (§5.26) — V1.2

**Binding when V1.2 is ACTIVE.**

Admitted plans **may** declare:

```yaml
coordinator:
  concurrency_group: "<human-readable-label>"
```

| Property | Value |
|----------|-------|
| Purpose | Human coordination + evidence only |
| Not | Repository mutex, merge queue, or MOI integration group |

Supplements §19; does not reintroduce MOI `synqdrive-main-integration`.

## 29. Governance refresh for V1.2 adoption (§5.27) — V1.2

**Binding when V1.2 is ACTIVE.**

When §15.3 activation merges, each **active** admitted Cursor Project **must** before the next merge or phase closeout:

1. Refresh per §22.1 (include §24–§29).
2. Record `GOVERNANCE_REFRESH=V1.2` + timestamp in phase evidence.
3. Apply new blocker classes (§17.3) and attestation block (§27) without restarting the workstream or re-admitting immutable plan SHAs.

Existing admitted plan SHAs and Owner decisions remain immutable.

### 29.1 Retained governance pillars (A/B/C — no expansion)

| Pillar | V1.2 role |
|--------|-----------|
| **A — Coordinator** | This document; V1.1 + V1.2 + **V1.3 (model policy)** ACTIVE per §15.4; **+ V1.4 (review integrity)** and **+ V1.5 (scope companions)** ACTIVE per §15.5–§15.6 |
| **B — CI efficiency** | Path-filter discipline, supersede policy — see MOI retirement measured baseline evidence |
| **C — Ledger fragments** | Optional milestones per §26 |

**MOI custom merge runtime** remains **retired** per [`merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md`](merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md).

---

## 30. Independent review evidence integrity (§5.28) — V1.4

**Binding when Amendment V1.4 is ACTIVE** (see header §15.5). Strengthens §7 and §8; **does not** waive mandatory CI, branch protection, or §7.2 reviewer model rules.

### 30.1 Mandatory review attestation fields

Every **independent review artifact** cited as a merge gate (repository `evidence/*`, structured attestation records per §30.7, or Project store internal review) **must** record:

| Field | Requirement |
|-------|-------------|
| `reviewed_head_sha` | **40-character** GitHub PR `head.sha` the reviewer examined |
| `implementer_agent_id` | Agent execution id(s) that authored the reviewed diff (or `HUMAN_OWNER`) |
| `remediation_agent_id` | When remediation is a **distinct** execution from the original implementer; else `SAME_AS_IMPLEMENTER` or omit only when no remediation occurred |
| `reviewer_agent_id` | **Distinct** from `implementer_agent_id` and `remediation_agent_id` when those performed implementation/remediation; or `HUMAN_OWNER` |
| `reviewer_model` | Verifiable platform slug per §7.2 / §30.5, or `HUMAN_OWNER` |
| `verdict` | `PASS`, `HOLD`, or `FAIL` only |
| `blocking_findings` | **Array** of `{ "id", "severity", "status" }`; empty array when none; **`PASS` invalid** if any `severity=BLOCKING` and `status≠CLOSED` |
| `independence_attestation` | Boolean `true` only when reviewer did not author reviewed diff (§7.1); **self-declared `true` without distinct execution is INVALID** |

Missing or malformed mandatory fields → **INCOMPLETE** → merge gate **HOLD** (validator → `REVIEW_REQUIRED`).

### 30.2 Verdict consistency and false PASS prohibition

| Pattern | Treatment |
|---------|-----------|
| Verdict **PASS** with open **BLOCKING** finding | **INVALID** — treat as **FAIL**; never merge |
| `blocking_findings` omitted or not an array | **INCOMPLETE** — **HOLD** |
| Implementer-authored `*_INDEPENDENT_*_REVIEW.md` without distinct §30.1 attestation | **Not** merge evidence |
| `reviewed_head_sha` older than verified PR HEAD after **material** commits | **Stale** — renew review (§8); prior PASS is historical only |
| Contradictory review left in tree | Supersede or remove; add `*_REVIEW_INTEGRITY_RECORD.md` (no false PASS) — exemplar [`P3_U006_REVIEW_INTEGRITY_RECORD.md`](../prospects/evidence/P3_U006_REVIEW_INTEGRITY_RECORD.md) |

Coordinator **must not** record `INDEPENDENT_REVIEW=PASS` in §14.1 unless a **complete** §30.1 attestation exists on the **verified PR HEAD**.

### 30.3 Identity separation (implementer, remediation, reviewer)

| Role | Rule |
|------|------|
| **Implementer** | Authored implementation commits in reviewed scope |
| **Remediation** | Distinct execution that fixes defects; may be same Coordinator turn but **different** subagent id required for independence claims |
| **Reviewer** | **Distinct** agent execution; did not implement or remediate reviewed diff |

Changing model inside one agent session **does not** create a reviewer. Coordinator-spawned reviewer subagents **briefed with implementer verdict language** are **invalid**.

### 30.4 Immutable FAIL history and append-only re-review

- **FAIL** and **HOLD** records with `blocking_findings` are **append-only history** — never silently deleted from evidence trees.
- Re-review **appends** a new artifact or new dated section; it **does not** overwrite prior FAIL text in place.
- Closing a finding requires explicit `status: CLOSED` on that finding id in the **renewed** review on current HEAD.

### 30.5 Model provenance

- Record **verified** `reviewer_model` slug from platform evidence (agent run metadata, assigned pin).
- `reviewer_model=UNKNOWN` → attestation authenticity **not mechanical** → `REVIEW_REQUIRED` until verified.
- Never claim Grok 4.7 / Composer ran without verifiable slug.

### 30.6 Finding resolution lifecycle

| State | Meaning |
|-------|---------|
| `OPEN` | Blocks PASS when severity is BLOCKING |
| `CLOSED` | Resolved on current HEAD; cite fix commit or Owner waiver id |
| `WAIVED` | **Owner-only**; record OD-* / PAD-DEC-*; does not waive mandatory CI |

Independent review must list **BLOCKING** ids explicitly before PASS.

### 30.7 Durable exact-HEAD attestations (not PR-body alone)

Merge-gate attestations **must** live in at least one **durable** channel:

1. Committed file under `architecture/**/evidence/` or [`coordinator-exact-head-attestations/`](platform-reorientation/evidence/coordinator-exact-head-attestations/) (schema §30.8), **or**
2. GitHub **PR review** or **issue comment** URL pinned to `reviewed_head_sha`, **or**
3. Project Agent Store path cited in §14.1 `EXACT_HEAD_ATTESTATION_URI`

PR description-only attestations are **supplementary** — **never** sufficient alone.

### 30.8 Attestation tampering, contradiction, and missing data

| Condition | Coordinator action |
|-----------|---------------------|
| SHA mismatch vs GitHub PR head | **INVALID** / stale |
| Same `reviewer_agent_id` as implementer | **INVALID** — self-review |
| Contradictory verdict history without integrity record | **HOLD** until reconciled |
| Missing `blocking_findings` array on PASS | **INCOMPLETE** |

Mechanical validator checks field shapes only (§30.11); semantic authenticity may still be `REVIEW_REQUIRED`.

### 30.9 No recursive review-only SHA churn

Commits that **only** add or edit independent-review markdown **without** substantive governance/product change **must not** be used to refresh merge gates while avoiding re-review of binding diffs.

Preferred pattern: substantive remediation commit(s) → **then** independent review on final HEAD → attestation in durable channel (§30.7). Historical reviews (e.g. pre-remediation PASS) remain **historical** — not merge gates after material HEAD movement.

### 30.10 Coordinator supervisor duties (see also §33.M)

Supervisor (Coordinator) **must**: register contradictions (§33.B), enforce identity separation (§30.3), refuse self-certification, and escalate Owner HOLD when attestations are `UNKNOWN` / `REVIEW_REQUIRED`.

### 30.11 Mechanical validation (`validate-coordinator-governance`)

Runs document invariants + **RI** review-integrity scenarios (≥22) + **SC** scope-tier scenarios (18). Outputs JSON + human report (suites reported separately). States: `VALID` | `INVALID` | `UNKNOWN` | `REVIEW_REQUIRED`.

**Limitations (honest):** does not parse all markdown review prose; does not verify platform run metadata offline; scope classifier is deterministic policy only — not live GitHub diff or Owner intent; does not replace human/Owner review for governance amendments.

### 30.12 Grandfathering

§7.2 grandfathering applies only to reviews **completed before** applicable amendment merge SHA on **unchanged** certified HEADs. No grandfathering for false PASS, stale SHA, or invalid identity on candidate merge HEAD.

---

## 31. Scope classification T0 / T1 / T2 (§5.29) — V1.5

**Binding when Amendment V1.5 is ACTIVE** (see header §15.6). Classifies **PR diff paths** — pre-dispatch admission is **§33.A** (not a §31 tier). Supersedes glob-only authorization; **fail closed** on protected or uncertain diffs.

### 31.1 Tier definitions (exact semantics)

| Tier | Name | Meaning |
|------|------|---------|
| **T0** | **`IN_SCOPE_PRIMARY`** | Paths explicitly named in admitted unit write scope **or** **proven equivalent** paths with the **same registered module owner** (admission or §33.B register). Primary deliverable (implementation / binding governance text when admitted). |
| **T1** | **`SAFE_TECHNICAL_COMPANION`** | Same-PR companions that do **not** expand functional behavior beyond T0 — **T1.1–T1.4** (§31.2). |
| **T2** | **`PROTECTED_OR_FUNCTIONAL_EXPANSION`** | Protected surfaces, foreign modules, product runtime outside T0, CI/MOI reactivation, uncertain ownership — **REJECT** / **HOLD** unless Owner decision / `owner_ack_globs`. |

**T1 is not a loophole for T0:** companions **must not** introduce runtime behavior outside admitted T0.

### 31.2 T1 subdivisions and T2 classes

| Sub-tier / class | Included (non-exhaustive) |
|------------------|---------------------------|
| **T1.1** | Owning module `architecture/**` authority artifacts for modules in T0 |
| **T1.2** | Registry / master plan append-only; MOI fragments + reconcile admission; rendered `PROGRESS_LEDGER.md` (**never** hand-edit `MOI_LEDGER_GENERATED_*`) |
| **T1.3** | `architecture/scripts/coordinator/**`, CG145 / coordinator amendment and review evidence |
| **T1.4** | `AGENTS.md` Coordinator section (i18n governance label — Owner-applied) |
| **T2 — protected runtime** | `backend/src/modules/auth/**`, shared guards, IAM flags without admission |
| **T2 — protected CI / merge** | `.github/workflows/**`, MOI custom merge runtime reactivation |
| **T2 — functional expansion** | `backend/` / `frontend/` not in T0 |
| **T2 — uncertain** | Ambiguous ownership → **HOLD** (§33.B) |

Mechanical helper: `architecture/scripts/coordinator/scope-classification.mjs` (`REVIEW_REQUIRED` / `UNKNOWN` when not mechanical).

### 31.3 Default T1 companions (Architectur-Updates)

Substantive workstreams: **T1.1–T1.2** for affected modules; **T1.3–T1.4** for coordinator governance PRs.

### 31.4 Manifest extension (with §25)

```yaml
coordinator:
  unit_id: PRS-U-P3-006
  governance_amendment_authorized: false  # set true only on Owner-merge coordinator governance PR admission
  owner_merge_note: ''                   # e.g. PR #2910 CG145
  t0_paths: []
  write_scope_globs:                   # T0 globs (legacy alias) — must match admission
    - 'backend/src/modules/prospects/**'
  t1_authority_module_globs:           # T1.1
    - 'architecture/prospects/**'
  companion_scope_globs:               # T1 hints (legacy alias; not authorization alone)
    - 'architecture/prospects/**'
  owner_ack_globs: []
  equivalent_t0: []                    # { from, to, module }
  diff_evidence: {}                    # optional structured per-path evidence (same-module test, DI mock, …)
```

**Protected governance binding** (`architecture/CURSOR_PROJECTS_COORDINATOR.md`, `AGENTS.md`): **never** mechanical **VALID** without explicit `governance_amendment_authorized` (and T0 path listing for the coordinator doc). Empty admission `{}` → **REVIEW_REQUIRED** / protected — **no** CG145-hardcoded auto-approve.

Paths outside **T0 + T1.\*** + Owner ack → **foreign** → **REJECT**. **No** filename-only safe classification.

### 31.5 Independent review scope verdict

Review **must** record `PASS`, `HOLD`, or `FAIL` for:

1. **T0** (`IN_SCOPE_PRIMARY`)
2. **T1** (`SAFE_TECHNICAL_COMPANION`, T1.1–T1.4)
3. **T2** (`PROTECTED_OR_FUNCTIONAL_EXPANSION`, fail closed)

---

## 32. Governance refresh for V1.4 / V1.5 adoption (§5.30) — V1.4 + V1.5

**Binding when Amendments V1.4 and V1.5 are ACTIVE.**

When §15.5–§15.6 activation merges, each **active** admitted Cursor Project **must** before the next merge or phase closeout:

1. Refresh per §22.1 (include §30–§35).
2. Record `GOVERNANCE_REFRESH=V1.4_REVIEW_INTEGRITY` and `GOVERNANCE_REFRESH=V1.5_SCOPE_COMPANIONS` + timestamp.
3. Apply §30 to **new** reviews immediately; apply §31 T0/T1/T2 to **new** PRs.

Existing admitted plan SHAs remain immutable.

---

## 33. Coordinator operational requirements A–M (§5.31) — V1.4 + V1.5

**Binding when V1.4/V1.5 ACTIVE.** **ADDITIONAL_COST=0**; included Build subscription only.

| ID | Requirement |
|----|-------------|
| **A** | **Pre-dispatch validation** — verify plan SHA, merge authorization, admitted **T0** paths, non-goals, mandatory gates **before** worker dispatch (**not** a §31 tier label) |
| **B** | **Contradiction register** — record plan vs code vs authority conflicts; fail closed until resolved or Owner decision |
| **C** | **Equivalent-path ambiguity** — when two admission paths could apply, **HOLD**; document chosen path + rejected alternative |
| **D** | **Three-unit lookahead** — maintain a rolling window of the **next three** bounded units with explicit dependencies and admission SHAs; unit **N+2** may be prepared read-only; **do not dispatch** unit **N+3** until units **N** and **N+1** have complete admission metadata (plan SHA, T0 scope, merge auth, gates); record window in phase evidence |
| **E** | **Bundled Owner decisions** — reference OD-* / PAD-DEC-* ids in admission; no implied Owner consent |
| **F** | **Ledger consolidation** — MOI: one **fragment** event per milestone + **reconcile admission** when required + `node architecture/scripts/moi/moi-ledger-render.mjs --write`; run `moi-ledger-validate.mjs` before push; **never** hand-edit inside `MOI_LEDGER_GENERATED_*`; after `main` sync re-render — do not commit stale generated hash |
| **G** | **Duplicate milestones** — refuse duplicate open milestone rows/fragments for same unit/PR; append status transitions instead |
| **H** | **§10 phase alignment** — continuous phase execution respects review integrity: no “phase complete” while `INDEPENDENT_REVIEW` incomplete or stale on HEAD |
| **I** | **Billing/subscription recovery** — prefer `cursor-subscriptions` (PR/CI/timer/until-green) over polling; bounded backoff; end turns while CI settles; **no** external paid APIs; **no** GrokBot config changes; on `until-green` wake merge `main` per §18 before re-verifying exact-HEAD gates |
| **J** | **Stale lock / duplicate worker** — one active worker per branch/write scope; detect duplicate dispatch; recover via §21 without duplicate merges |
| **K** | **P4 / P5 / P5.1 Supervisor playbooks** — see §34 (stall/recovery, pre-merge verify+merge, post-merge continuation); compatibility with §31 scope tiers documented only — no new automation |
| **L** | **Repository vs platform separation** — see §35; binding product truth in repo; Project store for coordination scratch/evidence cited by URI |
| **M** | **Supervisor duties** — Coordinator accountable; no self-certification; message Owner on HOLD; preserve historical reviews without laundering |

---

## 34. Supervisor playbooks P4 / P5 / P5.1 (§5.32)

Established **Coordinator Supervisor** phases (distinct from §31 scope tiers **T0/T1/T2**):

| Playbook | Supervisor meaning | Binding anchors |
|----------|-------------------|-----------------|
| **P4 — stall / recovery** | Detect §17.3 stall class; restore mergeability (§18); resume §21 checkpoints; bounded Grok escalation per §6.2; **no** merge while `RECOVERABLE_BLOCKER` unresolved | §17–§18, §21 |
| **P5 — pre-merge verify + merge** | §8 exact-HEAD CI + independent review on current SHA; §20 concurrent merge safety; merge only when §9 authorization explicit | §8–§9, §20 |
| **P5.1 — post-merge continuation** | Record merge SHA; append ledger fragment; refresh §17.1 inventory; advance §33.D lookahead; **do not** conflate merge with deploy, certification, or phase complete without §10 evidence | §10, §33.D–F |

**Compatibility only:** scope tier validation for PR diffs remains **§31** + `scope-classification.mjs`. Pre-dispatch admission checks remain **§33.A**. This section **does not** grant new permissions, automation, or CI workflow changes.

Evidence pointer: [`CG145_REQUIREMENT_TRACEABILITY_MATRIX_2026-12-24.md`](platform-reorientation/evidence/CG145_REQUIREMENT_TRACEABILITY_MATRIX_2026-12-24.md).

---

## 35. Repository vs platform store (§5.33)

| Surface | Role |
|---------|------|
| **Repository** (`SYNQDRIVE-alpha`) | Binding governance text, validators, module authorities, merge-gate evidence paths |
| **Project Agent Store** | Coordination reports, contradiction registers, optional attestation copies cited by `EXACT_HEAD_ATTESTATION_URI` |

Project store content **does not** override repo bindings. Cite absolute store paths in §14.1 when used.

---

## 36. Incident replay index #2900–#2909 (§5.34)

Prospective controls in §30–§31 address patterns from merges [#2900](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2900)–[#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909) (false PASS, stale HEAD, foreign IAM/auth, companion confusion). **RI** fixtures in `governance-regression-scenarios.json`; **SC** fixtures in `governance-scope-regression-scenarios.json` (SC-01–SC-18).