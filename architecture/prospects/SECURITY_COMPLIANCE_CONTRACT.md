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

## Contact eligibility — manual compliance (PRS-OP-012 Option A)

**In scope:** Manual documentation of contact eligibility, objections, and channel restrictions by authorized Master Admins; manual contact initiation; manual activity logging; AI-generated **draft** preparation only.

**Out of scope:** New automated channel-specific legal decision engine; multilevel compliance approval system; automated lawful-marketing determination; separate compliance dashboard; automated campaigns.

**States (documentation fields):** `UNREVIEWED` → `ELIGIBLE` | `RESTRICTED` | `BLOCKED` (per channel: phone, email) — **manual records**, not automated legal verdicts.

**Distinction:** Manual eligibility documentation ≠ legal permission. Mistral must **never** assert authoritative legal contact approval. Binding suppression and IAM/MFA/audit controls from PRS-F-024 remain mandatory; integrated actions must respect recorded **BLOCKED** / objections or remain disabled until legally approved.

**Automatic outreach:** PROHIBITED (no outbound integration in P1/P2 architecture without separate Owner + legal admission).

## Processing distinction

| Activity | Gate |
|----------|------|
| Research storage | lawful basis documented — **LEGAL_APPROVAL_REQUIRED** (PRS-OP-010) before scale |
| Marketing contact | manual workflow + legal gates |
| AI provider transmission | DPIA/processor assessment — **LEGAL_APPROVAL_REQUIRED** (PRS-OP-011) |
| Outreach execution | manual + assisted drafts only (PRS-OD-010 amended) |

## Positive security preservation

PRS-F-024 (MFA + catalog admin guards on existing prospects API) must remain baseline for new routes.

## ISO / GDPR alignment

Engineering targets per `ENGINEERING_COMPLIANCE_STANDARD.md` — **not** certification claims.

Control→evidence mapping in P8 certification pack per PRS-OD-019.