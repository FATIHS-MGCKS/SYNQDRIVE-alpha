# MCE-P2 CI baseline (P2-U1)

| Field | Value |
|-------|-------|
| Reference PR | [#2744](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2744) (MCE-P1 implementation) |
| PR head SHA | `004ec5461ae70c15832b990d08529ae92cbe6e7c` |
| Exact-head outcome | 22 checks; **20 successful** executed jobs on certification path (2 S4 suites skipped as N/A) |
| P2B.5 jobs executed | install, execution-authority, typecheck, backend matrix, frontend, Playwright, i18n, production build, nest boot, release isolation, module-registry, **ci-gate** |

**Post-P2 target:** qualified docs-only PRs under MCE allowlist execute **install + execution-authority + cert-diff-scope + ci-gate** on P2B.5; heavy matrix **skipped** with explicit attestation (not reported as executed).

**After merge measurement:** capture one qualified docs-only PR job count delta — append row below.

| PR | p2b5_matrix | executed P2B.5 jobs | Notes |
|----|-------------|---------------------|-------|
| _pending P2 validation_ | | | |