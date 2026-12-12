# MOI merge intent store (LITE-02+)

Append-only **trusted** merge authorization records (MOI-AMD-001). Workflow runs and native Actions concurrency may be canceled; intents **must not** be silently dropped.

| Path | Role |
|------|------|
| `records/` | Immutable admission payload per `request_id` |
| `events/` | Append-only status / reconcile events per `request_id` |
| `fixtures/` | CI and tabletop fixtures (not production queue) |

**Writers:** Trusted actor only (`FATIHS-MGCKS` or `cursor[bot]` until MOI App). Untrusted PR workflows must not mutate `records/` or `events/` on `main`.

**Shadow mode (LITE-02):** Integration workflow runs dual attestation and mandatory checks; **no** privileged merge to `main`.

See [`p1/MERGE_INTENT_CONTRACT.md`](../p1/MERGE_INTENT_CONTRACT.md) and `architecture/scripts/moi/intent-lib.mjs`.