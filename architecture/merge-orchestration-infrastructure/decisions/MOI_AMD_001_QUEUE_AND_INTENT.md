# MOI-AMD-001 — Approved Owner amendment (MOI-OD-010)

| Field | Value |
|-------|-------|
| **AMENDMENT_ID** | MOI-AMD-001 |
| **AFFECTED_OWNER_DECISION** | MOI-OD-010 |
| **SELECTED_OPTION** | **A+ modified** |
| **STATUS** | **APPROVED** (2026-12-12) |
| **Architecture context** | MOI_LITE_HYBRID_A_PLUS_C (**OWNER_APPROVED**) |

## Original requirement (preserved)

MOI-OD-010 (B+): design and certify for **≥10** concurrent workstreams; fair scheduling; starvation prevention; persistent merge queue; **one** exclusive final integration; free resources only.

## Approved amendment — effective requirement

Replace a **custom persistent queue execution engine** with:

1. **Persistent trusted merge intent records** (durable authorization source).
2. **Native GitHub Actions concurrency** with `queue: max` for execution serialization.
3. **Best-effort** native ordering (Owner accepts non-strict FIFO guarantee).
4. **Mandatory** fairness, starvation prevention, backpressure, overflow reconciliation.
5. **Idempotency** and protection against lost merge requests.

### Binding requirements (additive)

- Canceled, failed, interrupted, expired, or overflowed workflow runs **must not** silently erase authorized merge requests.
- Intent persistence **must** resist untrusted modification and unauthorized admission.
- Labels, comments, or workflow inputs **alone** are **not** sufficient authorization.
- Preserve original admission age on recovery/reschedule.
- Prevent indefinite starvation of continuously eligible requests.
- Minimal fairness/reconciliation logic only where native behavior is insufficient.
- No duplicate merge execution; reconcile ambiguous merges; revalidate before retry.
- Dependency ordering and controlled priority; bounded retries/backoff.
- No uncontrolled CI redispatch; complete audit trail.
- At most **one** exclusive final integration operation at a time.

### Capacity

| Item | Value |
|------|-------|
| **CERTIFICATION_TARGET_CONCURRENT_WORKSTREAMS_MINIMUM** | **10** |
| **ARTIFICIAL_ARCHITECTURE_CAPACITY_CEILING** | **NONE** |

Ten workstreams are a **minimum certification target**, not a hard maximum. Native queue capacity (≤100 pending) and runner limits handled via **backpressure** and **reconciliation**. **No** additional paid capacity.

All other MOI-OD-010 requirements remain binding.