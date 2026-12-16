# Administrative PR consolidation — survey (Owner decision required)

**No admitted multi-PR plan amended in this hotfix.** Candidates only.

| Pattern | Current shape | Consolidation candidate | Owner gate |
|---------|---------------|-------------------------|------------|
| Milestone closeout | Separate evidence PR + fragment PR | Single PR: fragments + evidence markdown when **no** runtime | Allowed today via classifier fast paths |
| Independent review | Often separate commit in same PR | Keep **separate files**; same PR is OK | Preserve reviewer independence |
| Scope + implementation | Multi-PR phases (HM P3D→P3E) | **Do not** collapse without plan admission update | Owner |
| Ledger reconcile | Must remain **dedicated** PR with v2 admission | Never merge with feature PR | #2757 binding |

Billing / HM / Master Dashboard: use **fragments-only** + evidence fast path; open reconcile only when tail hash required.