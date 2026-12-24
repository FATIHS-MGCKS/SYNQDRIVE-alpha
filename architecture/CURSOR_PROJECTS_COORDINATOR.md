# Cursor Projects Coordinator — execution governance (binding upon activation)

**Status:** `ACTIVE` (V1) — binding for Cursor Projects coordination on `main` since Owner-approved merge of [#2569](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2569) @ `377412a4c0b697b7a390a82b11728d395411f24b` (2026-12-08 UTC). Prior `PROPOSED` drafts on feature branches are historical only.

**Amendment V1.1:** `ACTIVE` — sections **§17–§23** (§5.15–§5.21) are **binding** on `main` since Owner-approved merge of [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) @ `dbe573fb31bca03c701ed3fd53205ac3270a551f` (2026-12-11 UTC). Prior `PROPOSED` text on feature branches and frozen ledger rows are historical only.

**Amendment V1.3 (model policy):** `ACTIVE` — **§6**, **§7.2**, and **§22.3** model selection policy are **binding** on `main` since Owner-approved merge of [#2802](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2802) @ `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` (2026-12-18 UTC). Distinct from V1.2 §24–§29. Evidence: [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_MODEL_POLICY_AMENDMENT_2026-12-18.md).

**Amendment V1.4 (review integrity):** `PROPOSED` until Owner merge — **§30** (§5.28) closes false-PASS / stale-HEAD / implementer-laundered review evidence (incident driver PRS [#2890](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2890)–[#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909), exemplar [#2903](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2903)). Evidence: [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md).

**Amendment V1.5 (scope companion handling):** `PROPOSED` until Owner merge — **§31** (§5.29) distinguishes **unit implementation scope** from **mandatory same-PR companions** (authorities, registry, ledger append, evidence). Same evidence file as V1.4.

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
REVIEWER_AGENT_ID=<distinct id or HUMAN_OWNER|N/A>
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
| Activation closeout | Header **ACTIVE** + §15.4 filled — reconciled on Owner merge of the V1.4/V1.5 governance PR (post-#2802 closeout gap TR-11 / TR-12) |

### 15.5 Amendment V1.4 (review integrity) record (pending Owner merge)

| Field | Value |
|-------|-------|
| Owner decision | `APPROVED_FOR_PR_PREPARATION` (not autonomous merge authorization) |
| Amendment scope | §30 review attestation fields, verdict consistency, `REVIEW_INTEGRITY_RECORD` pattern, §14.1 extensions |
| Incident driver | PRS Acquisition Center merges [#2890](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2890)–[#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909); exemplar integrity record [#2903](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2903) / [`P3_U006_REVIEW_INTEGRITY_RECORD.md`](../prospects/evidence/P3_U006_REVIEW_INTEGRITY_RECORD.md) |
| Autonomous merge | **Denied** (§13.1) |
| Hard boundaries | **No** CI workflow changes; **no** MOI reactivation; **MCE V1.0–V1.3** preserved |
| Evidence | [`platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md`](platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_AMENDMENT_2026-12-24.md) |

Upon Owner merge: set header **Amendment V1.4** to `ACTIVE`; fill PR number and merge SHA; append platform ledger row; update [`AGENTS.md`](../AGENTS.md) § Coordinator.

### 15.6 Amendment V1.5 (scope companion handling) record (pending Owner merge)

| Field | Value |
|-------|-------|
| Owner decision | `APPROVED_FOR_PR_PREPARATION` (not autonomous merge authorization) |
| Amendment scope | §31 unit vs companion scope; extends §25 write-scope manifest with `companion_scope_globs` |
| Autonomous merge | **Denied** (§13.1) |
| Hard boundaries | Same as §15.5 |
| Evidence | Same as §15.5 |

Upon Owner merge: set header **Amendment V1.5** to `ACTIVE`; fill PR number and merge SHA in this table; update [`AGENTS.md`](../AGENTS.md) § Coordinator.

---

## 16. Validation commands (documentation workstreams)

When Coordinator governance or related platform docs change substantively:

```bash
bash architecture/scripts/validate-module-registry.sh
bash architecture/scripts/coordinator/validate-coordinator-governance.sh
node architecture/scripts/coordinator/validate-coordinator-governance.mjs --regression
```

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
| **A — Coordinator** | This document; V1.1 + V1.2 + **V1.3 (model policy)** ACTIVE per §15.4; **+ V1.4 (review integrity)** and **+ V1.5 (scope companions)** when ACTIVE per §15.5–§15.6 |
| **B — CI efficiency** | Path-filter discipline, supersede policy — see MOI retirement measured baseline evidence |
| **C — Ledger fragments** | Optional milestones per §26 |

**MOI custom merge runtime** remains **retired** per [`merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md`](merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md).

---

## 30. Independent review evidence integrity (§5.28) — V1.4

**Binding when Amendment V1.4 is ACTIVE** (see header §15.5). Strengthens §7 and §8; **does not** waive mandatory CI, branch protection, or §7.2 reviewer model rules.

### 30.1 Mandatory review attestation fields

Every **independent review artifact** cited as a merge gate (repository `evidence/*`, Project store internal review, or PR body attestation) **must** record:

| Field | Requirement |
|-------|-------------|
| `reviewed_head_sha` | **40-character** GitHub PR `head.sha` the reviewer examined |
| `reviewer_agent_id` | Distinct agent execution id, or `HUMAN_OWNER` when Owner is the reviewer |
| `reviewer_model` | Actual platform model slug per §7.2, or `HUMAN_OWNER` |
| `verdict` | `PASS`, `HOLD`, or `FAIL` |
| `blocking_findings` | Enumerated ids severities; **`PASS` is invalid** if any finding marked **BLOCKING** remains open |
| `independence_attestation` | Reviewer did not author commits in the reviewed diff scope (§7.1) |

Missing any mandatory field → evidence is **incomplete**; treat merge gate as **HOLD**.

### 30.2 Verdict consistency and false PASS prohibition

| Pattern | Treatment |
|---------|-----------|
| Verdict **PASS** with open **BLOCKING** finding in the same artifact | **Invalid evidence** — downgrade to **FAIL** or **HOLD**; do not merge on it |
| Implementer-authored `*_INDEPENDENT_*_REVIEW.md` without a **distinct** reviewer attestation satisfying §30.1 | **Not** merge evidence |
| Review cites `reviewed_head_sha` **older** than current PR HEAD after material commits | **Stale** — renew independent review on current HEAD (§8) |
| Contradictory or superseded review file | **Remove or supersede** in the PR; add a `*_REVIEW_INTEGRITY_RECORD.md` documenting findings without claiming PASS (exemplar: [`prospects/evidence/P3_U006_REVIEW_INTEGRITY_RECORD.md`](../prospects/evidence/P3_U006_REVIEW_INTEGRITY_RECORD.md)) |

The Coordinator **must not** record `INDEPENDENT_REVIEW=PASS` in §14.1 closeout unless at least one **complete** attestation per §30.1 exists on the **verified PR HEAD**.

### 30.3 Coordinator-shaped review laundering

Prohibited:

- Spawning a reviewer subagent **briefed with implementer-authored verdict language** or expected PASS/FAIL outcome
- Treating a review performed **by the same agent execution** that authored the diff as independent
- Citing independent review **completed before** material remediation commits without re-review on the post-remediation HEAD

Prefer a **separate Cloud Agent run** for governance and security-certification PRs (§7.1).

### 30.4 Grandfathering interaction

§7.2 grandfathering applies only to reviews **completed before** the governing amendment merge SHA on unchanged certified HEADs. **No** grandfathering for contradictory PASS artifacts or stale `reviewed_head_sha` on the candidate merge HEAD.

---

## 31. Unit scope and mandatory same-PR companions (§5.29) — V1.5

**Binding when Amendment V1.5 is ACTIVE** (see header §15.6). Clarifies §2.1 declared write scope and §25 manifests; **does not** authorize foreign product/runtime paths.

### 31.1 Two-layer scope model

| Layer | Meaning |
|-------|---------|
| **Unit implementation scope** | Paths, modules, and runtime surfaces named in the admitted plan **unit** / work package (the product change being delivered) |
| **Mandatory same-PR companions** | Documentation and governance surfaces required **in the same PR** by existing repository rules for that substantive change |

### 31.2 Default mandatory companions (non-exhaustive)

When a substantive unit change lands, companions **ordinarily include** (when applicable — not optional scope expansion):

- Affected **module authority** artifacts under `architecture/<module>/`
- Central registry updates in [`SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../SYNQDRIVE_RENTAL_ARCHITECTURE.md) when registry facts change
- **Append-only** [`PROGRESS_LEDGER.md`](platform-reorientation/PROGRESS_LEDGER.md) rows when platform-scoped
- [`SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md`](platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md) when platform facts change
- Module `evidence/*` records and `ARCHITECTURE_GOVERNANCE` completion blocks per [`.cursor/rules/Architectur-Updates.mdc`](../../.cursor/rules/Architectur-Updates.mdc)
- SynqDrive Code → Changes / Architektur entries when implementation or architecture graphs change

Companions **must not** introduce new product runtime behavior **outside** the unit deliverable unless explicitly admitted.

### 31.3 Foreign-path prohibition

Edits outside **unit implementation scope** + **§31.2 companions** are **foreign scope** — **REJECT** at independent review unless the admitted plan SHA or Owner decision expands scope.

**Examples of foreign scope (incident class PRS [#2903](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2903)):** shared auth guards, IAM module flags, or cross-module API surfaces not named in the unit admission.

### 31.4 Optional manifest extension (with §25)

Admitted plans **may** declare companions explicitly:

```yaml
coordinator:
  write_scope_globs:
    - 'backend/src/modules/prospects/**'
  companion_scope_globs:
    - 'architecture/prospects/**'
    - 'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md'
    - 'architecture/platform-reorientation/PROGRESS_LEDGER.md'
```

| Rule | Enforcement |
|------|-------------|
| Paths only in `companion_scope_globs` | Allowed as companions — not unit expansion |
| Paths outside both glob lists | Foreign — fail review unless admission amended |

### 31.5 Independent review obligation

Independent review **must** state **PASS** or **FAIL** on:

1. Unit implementation scope alignment
2. Companion classification (no smuggled foreign runtime behavior)

Unresolved foreign-scope **FAIL** blocks merge.

---

## 32. Governance refresh for V1.4 / V1.5 adoption (§5.30) — V1.4 + V1.5

**Binding when Amendments V1.4 and V1.5 are ACTIVE.**

When §15.5–§15.6 activation merges, each **active** admitted Cursor Project **must** before the next merge or phase closeout:

1. Refresh per §22.1 (include §30–§31).
2. Record `GOVERNANCE_REFRESH=V1.4_REVIEW_INTEGRITY` and `GOVERNANCE_REFRESH=V1.5_SCOPE_COMPANIONS` + timestamp in phase evidence.
3. Apply §30 attestation fields to **new** independent reviews immediately; apply §31 scope/companion rules to **new** PRs without re-admitting immutable plan SHAs.

Existing admitted plan SHAs and Owner decisions remain immutable.