# Coordinator governance regression — realistic examples

See `governance-regression-scenarios.json` for machine fixtures. Human-readable samples:

## Valid PASS (RI-02)

```json
{
  "reviewed_head_sha": "<40-char PR head>",
  "implementer_agent_id": "bc-…",
  "reviewer_agent_id": "bc-… (distinct)",
  "reviewer_model": "cursor-grok-4.7-high",
  "verdict": "PASS",
  "blocking_findings": [],
  "independence_attestation": true
}
```

## False PASS caught (RI-01)

Same as above but `"blocking_findings": [{ "id": "F1", "severity": "BLOCKING", "status": "OPEN" }]` → **INVALID**.

## Owner waiver (RI-21)

`"status": "WAIVED"` on BLOCKING → mechanical **VALID** for PASS; Owner OD-* must exist in review prose.

## Limitations

- Validator does not diff `backend/` for foreign T1 paths.
- `reviewer_model` allowlist is conservative; unknown slugs → **REVIEW_REQUIRED**, not auto-fail.