# WBI — Cross-Workstream Dependency Matrix

**Audit date:** 2026-12-11  
**Repository:** FATIHS-MGCKS/SYNQDRIVE-alpha

## Active / open overlapping PRs (GitHub search)

Search: `repo:FATIHS-MGCKS/SYNQDRIVE-alpha whatsapp OR communication is:open` → **25** open PRs (sample themes below). WBI-P0 **does not** modify foreign PRs.

| Theme | Example open PR direction | WBI impact |
|-------|---------------------------|------------|
| Communication production readiness | docs/runbooks for Communication activation | **Consumer** — CC go-live gates projection + health |
| Billing P7 traceability | Legacy removal, certification gates (#2615 merged main) | **Dependency** — define `addon.whatsapp` enforcement with Billing owners |
| Coordinator V1.1 | Governance activation evidence on `main` | **Process** — autonomous merge **not** authorized for WBI-P0 |
| EMI / email | Separate channel workstreams | **Parallel** — no write scope overlap |
| VAI / voice | Voice webhooks, replay workers | **Pattern reference** — async webhook replay (WBI gap) |

*Note:* Exact PR numbers drift; re-run GitHub search before P1 admission.

## Producer → consumer matrix

| Producer workstream | Delivers | Consumer (WBI) | Admission / handoff |
|--------------------|----------|----------------|---------------------|
| **Communication Center (EMI/CC)** | Canonical inbox, reply, attachment model, operational health | WBI projection + legacy HTTP deprecation | Require projection flags documented; merge CC persistence before disabling legacy routes |
| **Billing / Pricebook** | `addon.whatsapp` feature key, catalog | WBI runtime gate (missing) | Owner decision OD-WBI-002; Billing defines meter events |
| **IAM / Users** | `communication` permission module | All WA + CC routes | Stable permission keys before Master Admin WA |
| **Organizations** | Tenant lifecycle | WA config row 1:1 | Multi-number decision OD-WBI-001 |
| **AI Platform (future)** | LLM provider ports, governance | Optional suggest/auto-reply | Must not block non-AI paths; see decoupling doc |
| **VAI** | Calling | Optional click-to-call from WA | Explicit NOT_APPLICABLE unless Owner extends |
| **Workflows** (NOT_STARTED) | Event-driven automations | `WhatsAppAutomationHooksService` | Register workflow events before auto reminders |
| **Coordinator** | Multi-phase admission | WBI-P1 plan | P0 PR merge + Owner decisions |

## Shared write scopes (conflict avoidance)

| Path glob | Owner | WBI-P0 touch |
|-----------|-------|--------------|
| `architecture/whatsapp/**` | WBI | **YES** (docs only) |
| `backend/src/modules/whatsapp/**` | WBI | **NO** (P0 prohibited) |
| `backend/src/modules/communication/**` | Communication | Read-only in P0 |
| `architecture/communication/**` | Communication | Read-only in P0 |
| `architecture/billing-saas/**` | Billing | Read-only |
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` | Platform | Append row only |

## Migration / sequencing dependencies (P1 candidates)

1. Fix webhook verify + unique `phone_number_id` **before** production Meta subscription.
2. Enforce `addon.whatsapp` **with** Billing meter design (parallel PRs, shared Owner decision).
3. Embedded Signup **after** tenant credential model decision (OD-WBI-003).
4. Decouple quick actions from `WhatsAppAi*` **before** marketing “AI” rename.
5. Communication projection default-on **after** CC production gate satisfied (foreign workstream).

## Authority conflicts

**None fail-closed in P0 documentation.** Documented tension: Billing resolver vs missing enforcement (WBI-P0-006) — requires Owner decision, not silent resolution.