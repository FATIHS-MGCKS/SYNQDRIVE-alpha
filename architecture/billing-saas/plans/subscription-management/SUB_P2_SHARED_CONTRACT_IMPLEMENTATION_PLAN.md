# SUB-P2 — Shared contract implementation plan

**PR:** SUB-P2-PR-001 (SF1 producer).

## Artifacts under `architecture/billing-saas/contracts/cbe/`

| Contract | Version | Producer |
|----------|---------|----------|
| `cbe.lifecycle-command.v1` | sealed JSON Schema | SUB |
| `cbe.lifecycle-command-result.v1` | sealed | SUB |
| `cbe.outbox.subscription-changed.v1` | sealed | SUB |
| `cbe.discount-projection.v1` | sealed | SUB emits, STI executes |
| Mirror DTO references | read-only types | STI implements payloads |

## Generation job

- Single barrel export path in backend; CI validates schema hash pins.
- STI reviews in STI-P2-PR-001; no duplicate schema forks.

## Acceptance

CAT-01, CAT-02 on merge of PR-001 + STI-P2-PR-001.