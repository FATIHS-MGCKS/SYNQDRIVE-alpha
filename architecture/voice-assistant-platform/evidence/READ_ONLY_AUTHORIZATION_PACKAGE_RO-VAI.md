# VAI — Read-only authorization package (RO-VAI-01 .. 05)

**Status:** **PREPARED** — awaiting explicit Owner authorization per operation.  
**Not executed** under post-merge closeout operation.  
**No secrets, credentials, or customer PII** in repository evidence artifacts.

## Common controls (all RO-VAI)

| Control | Requirement |
|---------|-------------|
| Mode | **Read-only** — no mutations, deploys, restarts, flag arms, migrations, or provider writes |
| Evidence storage | Cursor/operator secure store + optional redacted markdown attestation **without** secret values |
| Prohibited | Copying `.env` values, API keys, tokens, recordings, transcripts, full phone numbers, customer names/emails into git |
| Acceptance | Signed attestation checklist + SHA of `main` referenced + operator identity + timestamp (Europe/Berlin) |
| DSRG | Comply with [`../../dsrg/DEPLOYMENT_AUTHORIZATION.md`](../../dsrg/DEPLOYMENT_AUTHORIZATION.md) — these ops are **not** production deploy |

---

## RO-VAI-01 — Production environment and flag baseline

| Field | Value |
|-------|-------|
| **Closes deferral** | DEFERRAL-01 (partial/full per attestation scope) |
| **Systems** | Production VPS (`srv1374778.hstgr.cloud` path A), deployed SynqDrive backend replicas |
| **Exact scope** | List env **variable names** touching voice/Twilio/EL/flags; boolean/string **presence** only for non-secret flags; `git rev-parse HEAD` on `/opt/synqdrive/current`; voice feature flag keys from code registry; process roles (3001/3002) **read-only** |
| **Data minimization** | No `.env` file contents; no secret values; no DB URLs with passwords |
| **Redaction** | Hostnames as documented; hash or truncate any accidental capture |
| **Prohibited** | `export` secrets to chat; restart PM2/systemd; toggle flags; SSH beyond read commands |
| **Acceptance evidence** | `RO-VAI-01-ATTESTATION.md` (operator-held) listing keys + flag states + deploy SHA + drift notes vs `main` |
| **Earliest gate** | Before master plan **admission** if plan asserts prod configuration (**B**) |
| **Latest gate** | Before production activation (**F**) |

---

## RO-VAI-02 — Aggregate production database inventory

| Field | Value |
|-------|-------|
| **Closes deferral** | DEFERRAL-02 |
| **Systems** | Production Postgres (read-only role or operator-mediated queries) |
| **Exact scope** | `COUNT(*)` / grouped counts on voice-related tables (`Voice*`, conversation, number, agent bindings per schema audit); org cardinality buckets; null/orphan indicators **aggregates only** |
| **Data minimization** | No `SELECT *`; no row samples; no org names |
| **Redaction** | Table names only; counts as integers |
| **Prohibited** | INSERT/UPDATE/DELETE; migrations; COPY to repo |
| **Acceptance evidence** | `RO-VAI-02-ATTESTATION.md` with query hashes + counts + integrity notes |
| **Earliest gate** | Plan **admission** if migration chapter present (**B**) |
| **Latest gate** | Immediately before migration readiness (**D**) |

---

## RO-VAI-03 — Twilio and ElevenLabs read-only inventory

| Field | Value |
|-------|-------|
| **Closes deferral** | DEFERRAL-03 |
| **Systems** | Twilio API, ElevenLabs API (or approved MCP read tools) |
| **Exact scope** | Account/subaccount ids (last-4 or internal alias ok); phone number inventory count; webhook URL **paths** without secrets; EL agent/voice ids count; capability flags documented in provider matrix |
| **Data minimization** | No auth headers logged; no recording URLs with tokens |
| **Redaction** | Mask E.164 to country+last-2 if listing required |
| **Prohibited** | Purchase/release numbers; agent deploy; webhook mutation; test calls |
| **Acceptance evidence** | `RO-VAI-03-ATTESTATION.md` + drift vs [`../PROVIDER_CAPABILITY_MATRIX.md`](../PROVIDER_CAPABILITY_MATRIX.md) |
| **Earliest gate** | Stage **S1**; impl topology phases (**C**) |
| **Latest gate** | Binding topology activation **F** |

---

## RO-VAI-04 — Stripe SKU mapping (read-only)

| Field | Value |
|-------|-------|
| **Closes deferral** | DEFERRAL-05 |
| **Systems** | Stripe Dashboard / Stripe read API under Billing owner |
| **Exact scope** | Product/price ids mapping to `addon.voice_agent` and related entitlements; trial vs recurring representation; confirm single Billing SSOT |
| **Data minimization** | No Stripe secret keys; no customer ids |
| **Redaction** | Internal Stripe ids allowed; no card data |
| **Prohibited** | Price create/update; subscription mutation |
| **Acceptance evidence** | Mapping table approved by Billing authority; `RO-VAI-04-ATTESTATION.md` |
| **Earliest gate** | Commercial implementation phase admission (**C** paid) |
| **Latest gate** | Paid production launch (**F**) |
| **Cross-workstream** | Coordinate X-01 Billing — no silent edits to Billing authority in VAI stream |

---

## RO-VAI-05 — Sanitized visual evidence (Master Admin Voice)

| Field | Value |
|-------|-------|
| **Closes deferral** | DEFERRAL-06 |
| **Systems** | Staging or local FE with sanitized fixtures; Playwright |
| **Exact scope** | Screenshots/video of Master Voice/commercial/security surfaces defined in ODC-VAI-004; desktop + one mobile breakpoint |
| **Data minimization** | Synthetic org names; no real tenant data |
| **Redaction** | Blur any accidental PII; no production URLs with session tokens |
| **Prohibited** | Production operator login unless separately authorized |
| **Acceptance evidence** | Artifact bundle under `/opt/cursor/artifacts/` or secure store; checklist vs FEUX L0–L4 |
| **Earliest gate** | Master UI implementation phase (**C**) |
| **Latest gate** | ODC-VAI-004 final UX acceptance |

---

## Authorization request template (Owner)

```
I authorize RO-VAI-0N under READ_ONLY_AUTHORIZATION_PACKAGE_RO-VAI.md scope.
Spending cap (if applicable): ...
Operator: ...
Expiry: ...
```

Record approvals in Voice `decisions/DECISION_REGISTER.md` via future Owner Decision row — **not** in this closeout PR unless Owner text provided.