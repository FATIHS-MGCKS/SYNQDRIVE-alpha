# Coordinator exact-HEAD attestation records (CG-V1.4 §30.7)

Durable merge-gate attestations **supplement** markdown review files. PR-body-only claims are **not** sufficient.

## Schema (`moi.coordinator.attestation.v1`)

| Field | Required | Notes |
|-------|----------|-------|
| `schema` | yes | `moi.coordinator.attestation.v1` |
| `reviewed_head_sha` | yes | 40-char GitHub PR head |
| `implementer_agent_id` | yes | |
| `remediation_agent_id` | no | Distinct id when applicable |
| `reviewer_agent_id` | yes | Must differ from implementer/remediation |
| `reviewer_model` | yes | Verifiable slug or `HUMAN_OWNER` |
| `verdict` | yes | `PASS` \| `HOLD` \| `FAIL` |
| `blocking_findings` | yes | Array (may be empty) |
| `independence_attestation` | yes | Boolean |
| `attestation_uri` | yes | This file path, or GitHub comment/review URL |
| `issued_at` | yes | ISO-8601 UTC |

Store JSON files here as `{OPERATION}_{HEAD_SHA_SHORT}.json` when using repo channel.