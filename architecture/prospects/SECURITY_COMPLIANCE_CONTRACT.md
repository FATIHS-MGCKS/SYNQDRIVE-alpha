# PRS — security & compliance contract

**Owner:** PRS-OD-008, 009, 010

## Scope

Platform-global prospects; **default deny** via existing IAM/RBAC/MFA — no parallel auth system.

## Conceptual permissions (map to IAM in P3)

| Capability | Suggested slug |
|------------|----------------|
| Read prospects | `master.prospects.read` |
| Create/update | `master.prospects.write` |
| Import | `master.prospects.import` |
| Research export | `master.prospects.export.research` |
| Compliance export | `master.prospects.export.compliance` |
| AI research submit | `master.prospects.ai.research` |
| AI admission | `master.prospects.ai.admit` |
| Lifecycle transition | `master.prospects.lifecycle` |
| Assignment | `master.prospects.assign` |
| Contact eligibility admin | `master.prospects.contact_policy` |
| Convert | `master.prospects.convert` |
| Archive/erase | `master.prospects.retention.admin` |

Coordinate new permission rows with IAM authority — **no IAM edits in P1 PR**.

## Contact eligibility states

`UNREVIEWED` → `ELIGIBLE` | `RESTRICTED` | `BLOCKED` (per channel: phone, email)

Server-side enforcement on any integrated outreach action; fail closed.

## Processing distinction

| Activity | Gate |
|----------|------|
| Research storage | lawful basis documented — **LEGAL_APPROVAL_REQUIRED** before scale |
| Marketing contact | eligibility + Owner/legal gates |
| AI provider transmission | DPIA/processor assessment — **LEGAL_APPROVAL_REQUIRED** |
| Outreach execution | manual + assisted only (PRS-OD-010) |

## Positive security preservation

PRS-F-024 (MFA + catalog admin guards on existing prospects API) must remain baseline for new routes.

## ISO / GDPR alignment

Engineering targets per `ENGINEERING_COMPLIANCE_STANDARD.md` — **not** certification claims.

Control→evidence mapping in P8 certification pack per PRS-OD-019.