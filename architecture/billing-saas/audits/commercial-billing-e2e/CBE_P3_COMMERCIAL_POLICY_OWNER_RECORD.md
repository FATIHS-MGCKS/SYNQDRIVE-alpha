# CBE-P3 — Commercial policy Owner record (approved)

**Mode:** append-only policy evidence | **Implementation:** NOT authorized

## Predecessor

PR **#2721** merged @ `1334819f733d99b8c47f066cf599bfd8c321d541` (head `a82a7387f`).

## OPD-01 — APPROVED — Option C: Configurable Dunning & Grace Period Policy

**Standard grace period:** **14 calendar days.**

| Rule | Policy |
|------|--------|
| Productive access during grace | **Available** during valid grace unless another independent suspension applies |
| Org exceptions | Configurable, explicitly authorized |
| Payment retries | Reuse **Stripe Smart Retry** where eligible |
| Commercial authority | **SYNQDRIVE (SUB)** owns grace-period and entitlement decisions |
| Notifications | Auto payment notifications + suspension warnings |
| Reminder schedule | Day **0** failure notice; **3** reminder; **7** reminder; **12** final warning; **14** productive access suspension |
| During grace | Preserve billing, payment remediation, permitted data access |
| After settlement | Auto reactivation if no other suspension |
| Data | No deletion due to payment failure |
| **Implementation safeguards** (not separate Owner policies) | Repeated failures / duplicate webhooks must **not** reset grace anchor; grace state **auditable** and fed to **Entitlement Bridge**; Stripe financial facts **not** overridden by local grace |

Technical edge cases: master planning only — **no** additional commercial policies invented.

## OPD-02 — APPROVED — Option C: Controlled Free-License Governance

| Rule | Policy |
|------|--------|
| Who may grant | Explicitly authorized employees within delegation boundaries |
| Indefinite free | Requires **Owner** approval |
| IAM | Granular permissions on existing Permission Engine; step-up MFA for sensitive grants/changes |
| Controls | Mandatory justification; explicit org + product scope; validity period or Owner-approved indefinite |
| Audit | Complete history; automatic expiry evaluation; authorized revocation anytime |
| Suspension | Administrative suspension remains authoritative |
| Commercial | **No** automatic conversion to paid contract |
| Architecture | Reuse **Entitlement Bridge**; no competing license authority |

**Distinctions (mandatory):**

1. Active commercial subscription with **100% discount**
2. Authorized **free-license exception**
3. **Trial** entitlement
4. **Internal/test** org classification

A **100% discount does not** classify an org as internal/test.

**Delegation limits:** Not numerically approved — **fail-closed defaults** until explicit limits authorized. **No** actual grants or max durations invented.

## Remaining OPD (not newly approved this operation)

| ID | Status |
|----|--------|
| OPD-03 | Technical design limitation — validated Stripe mappings; fail-safe |
| OPD-04 | Production release gate — no prod catalog consumer activation |
| OPD-05 | Billing KPI authority dependency — admitted KPI plan preserved |

**TOTAL_OWNER_APPROVALS_RECORDED:** 9 (OD-CBE-P2-001–007 + OPD-01 + OPD-02)