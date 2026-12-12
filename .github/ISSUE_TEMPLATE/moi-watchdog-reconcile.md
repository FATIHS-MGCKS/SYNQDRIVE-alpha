---
name: MOI watchdog reconcile
description: Coordinator follow-up for stale MOI intents or dirty PR mergeability (opened by watchdog or agent).
title: "[MOI reconcile] "
labels:
  - moi
body:
  - type: markdown
    value: |
      **Not an autonomous merge request.** Coordinator V1.1 owns conflict recovery; MOI watchdog only surfaces drift.

  - type: input
    id: request_id
    attributes:
      label: Intent request_id (UUID)
      placeholder: "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx"
    validations:
      required: true

  - type: input
    id: pr_number
    attributes:
      label: PR number
    validations:
      required: true

  - type: textarea
    id: finding_codes
    attributes:
      label: Watchdog finding codes (comma-separated)
      placeholder: NEEDS_RECONCILE, PR_DIRTY, STALL_INTEGRATION_STARTED
    validations:
      required: true

  - type: textarea
    id: report_link
    attributes:
      label: Reconcile report artifact or run URL
    validations:
      required: false