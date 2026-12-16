# MCE V1.1 — Certification HEAD freeze (Coordinator playbook)

Normative binding text: [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../../../CURSOR_PROJECTS_COORDINATOR.md) §18.4.

## Quick rules

| Do | Do not |
|----|--------|
| Merge when exact-HEAD CI + review green on certification SHA | Push “sync main” commits when PR is still mergeable |
| Log SHA change + reason when invalidating certification | Cosmetic/status-only commits after certification |
| Renew review when material scope or conflict resolution changes behavior | Assume skipped P2B5 jobs equal product PASS |

## Invalidation log template (PR comment or evidence)

```
CERT_INVALIDATION
prior_sha:
new_sha:
reason: CONFLICT | DEPENDENCY | MATERIAL_DEFECT | BRANCH_PROTECTION
review_renewal_required: YES|NO
```