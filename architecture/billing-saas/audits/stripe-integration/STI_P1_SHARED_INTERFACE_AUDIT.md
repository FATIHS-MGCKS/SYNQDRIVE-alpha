# STI P1 — Shared interface audit (STI facets)

**Dual entitlement plane:** **PRESERVED** — STI audited provider sync only; no unification attempted.

| Group | IDs | STI disposition |
|-------|-----|-----------------|
| G-01 Outbox | 0012, 0044, 0091 | **AUDITED** — Stripe listener on `SUBSCRIPTION_CHANGED`; correlation defects STI-F003 |
| G-02 IAM | 0034, 0085 | **AUDITED** — MASTER_ADMIN gate on sync/recon; delegate policy STI-F028 |
| G-03 Entitlements read | 0033 | **HANDOFF SUB** — no Stripe trigger on product assign |
| G-04 HTTP clients | 0067, 0068 | **AUDITED** — tenant/master Stripe endpoints traced |
| G-05 Contracts | 0070 | **AUDITED** — doc/code drift possible; no contract edit in P1 |
| G-06 Ledger | 0100 | **READ** — baseline only |

**SHARED_INTERFACE_ITEMS_AUDITED:** 10/10 (STI-relevant aspects).
