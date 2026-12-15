# SUB-P2 — Release and production admission plan

Lifecycle labels (binding): **IMPLEMENTED / TESTED / MERGED / DEPLOYED / PRODUCTION_VERIFIED** — merge ≠ deploy.

## Gates (sequential)

1. **Owner Plan Admission** — binds plan digest + PR register.
2. **Implementation merge** — per PR autonomous class in `SUB_P2_AUTONOMOUS_EXECUTION_CONTRACT.md`; CI Exact-Head each PR.
3. **Schema deploy** — VPS migrate with backup; SUB-owned migrations only in SUB PRs.
4. **Stripe Test Mode** — STI-led; SUB validation via T3 E2E.
5. **OPD-04 production catalog** — STI-P2-PR-022; explicit Owner arm; not default in SUB-P2.
6. **Production read-only evidence** — F-030 closure PR-052.
7. **Owner deploy instruction** — DSRG; `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` only on request.

PR-053 documents release notes + attestation template; no deploy in planning operation.