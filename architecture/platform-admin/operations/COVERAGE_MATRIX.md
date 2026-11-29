# Observation coverage matrix

| Signal class | Observation scope | Expected platform coverage | Replica-local sufficient? | On incomplete coverage |
|--------------|-------------------|----------------------------|---------------------------|-------------------------|
| Readiness deps | REPLICA | Each replica may differ per nginx route | **No** for platform HEALTHY | UNKNOWN / PARTIAL |
| Queue counts | PLATFORM (shared Redis) | Any worker-enabled replica with Redis access | Partial if only one replica observed | UNKNOWN; never idle-zero mask |
| Worker enabled flag | REPLICA | Per-instance metric in Prometheus | Local disabled = platform fault | INCOMPLETE not N/A |
| Scheduler leader | PLATFORM | Exactly one LEADER with valid lease | Follower alone ≠ scheduler fault | UNKNOWN if lease unknown |
| DIMO token snapshot | REPLICA | Per answering HTTP replica | Local token ≠ fleet connectivity | Label replica scope in DTO |
| DIMO poll history | PLATFORM | DB aggregate | N/A | Fresh query of history |
| Backup/resilience | HOST | Single VPS textfile | N/A | UNKNOWN if missing |
| Backend `up` | PLATFORM | Prometheus targets (currently 2) | **Never** certify platform from one local ready | OD6 |
| Alertmanager | PLATFORM (host) | Active alerts list | N/A | OD8 ingestion optional |

## PR #2547 note (proposed, non-canonical)

Introduced `applicability`/`coverage` fields but still maps `workers_not_enabled` to NOT_APPLICABLE — **contradicts** Scaling Process and PAD-CON-005.