# STI-P2-PR-024 — Stripe Test Mode certification harness (code-only)

**Date:** 2026-12-23  
**Phase:** PH-7-TM  
**Baseline:** `main` @ `0d4379f1cf366814014ba82e889a0b1c390064af`  
**Owner reservation token (record only, no gate waivers):** `bba465f129fc43ae9a08dd2538373675`  
**Predicates:** Owner Plan Admission EFFECTIVE; STI-P2-PR-010, PR-012, PR-014 merged

## Finding

| ID | Change |
|----|--------|
| STI-F024 | Repeatable certification harness + evidence bundle schema for genuine Stripe Test Mode (execution separately Owner-authorized) |

## Scope (files)

| File | Role |
|------|------|
| `backend/src/modules/billing/stripe-sandbox.fixture.util.ts` | `STRIPE_TEST_MODE_WRITE` gate, redaction helpers |
| `backend/scripts/cert/stripe-test-mode/**` | Scenario registry JA-STI-01..10, runner, CLI, evidence serializer |
| `backend/src/modules/billing/sti-acc-f024-tm-bundle.acceptance.spec.ts` | **ACC-F024-TM-BUNDLE** |
| `architecture/billing-saas/audits/stripe-integration/STI_P2_STRIPE_TEST_MODE_EVIDENCE_BUNDLE_SCHEMA.md` | Operator evidence contract |

**Excluded:** production activation, live Stripe execution in CI, financial flag arming

## Authorization

| Env | Default | Role |
|-----|---------|------|
| `STRIPE_TEST_MODE_WRITE` | unset | Affirmative value required for `--execute` (no Stripe writes without it) |
| `STRIPE_TEST_MODE_OWNER_RESERVATION_TOKEN` | unset | Optional hash prefix recorded in evidence |
| `STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED` | **off** | Unchanged |

Genuine Stripe Test Mode API mutations: **SEPARATE_OWNER_AUTHORIZATION** per `STI_P2_AUTONOMOUS_EXECUTION_CONTRACT.md`.

## Acceptance (code-only)

- **ACC-F024-TM-BUNDLE** — registry completeness, authorization gates, evidence serializer, zero network without write auth (`npm run test:billing:stripe-test-mode-cert`)

## Rollback

Remove cert scripts usage; harness is additive. No runtime production behavior change.

## Prohibitions respected

No live Stripe Test Mode execution in CI; no production deploy; no governance label edits; no gate waivers.

## P4 recovery (Production DB guard manifest)

**Token:** `68e786a96f5a4beda505c4d36eaa6aa7`  
**Fix:** Regenerated `backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256` for `backend/package.json` (cert npm scripts). Verified `bash backend/scripts/test/production-database-guard-bootstrap-dry-run.sh` PASS.

## P4 recovery (rebase onto main post SUB #2898)

**Token:** `e6b4ae07852f4e3c9d7bbcafda12dac2`  
**Base:** `origin/main` @ `7322928d319d7824b3fce50f22efcc150518d536`  
**Conflict:** `AUDIT_MANIFEST.md` — retained SUB-P2-PR-029, SUB-P2-PR-030, and STI-P2-PR-024 rows.  
**Guard manifest:** `backend/package.json` hash `85785aef68a6e41034b5b3ac851e8fdad6fcea129e9b50005be061f267f04dfa` (unchanged after rebase; dry-run PASS).