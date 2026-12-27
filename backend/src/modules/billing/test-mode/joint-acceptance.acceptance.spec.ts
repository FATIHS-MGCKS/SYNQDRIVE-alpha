import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { STRIPE_TEST_MODE_WRITE_ENV } from '../stripe-sandbox.fixture.util';
import { NoopStripeTestModeCertNetworkPort } from '../../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.network-port';
import {
  FS_MOBILITY_PRODUCTION_ORG_ID,
  JOINT_ACCEPTANCE_EVIDENCE_SCHEMA,
  JOINT_ACCEPTANCE_ISOLATED_TEST_ORG_ENV,
  STRIPE_TEST_ADMISSION_ENV,
} from './joint-acceptance.constants';
import {
  FS_MOBILITY_REPLAY_SCENARIO_REGISTRY,
  assertFsMobilityReplayRegistryComplete,
} from './fs-mobility-scenario.registry';
import {
  assertExecuteModeJointAuthorization,
  assertOrganizationSafeForHarnessMutation,
  buildJointAdmissionEvidence,
  resolveStripeTestAdmission,
} from './joint-acceptance.authorization';
import {
  evaluateT3FinancialTruthClosure,
  runJointAcceptanceHarness,
} from './joint-acceptance.harness';
import { NoopJointAcceptanceNetworkPort } from './joint-acceptance.network-port';

const repoRoot = resolve(__dirname, '../../../../..');

describe('SUB-P2-PR-052 joint STI/SUB Stripe Test Mode harness', () => {
  describe('F.S Mobility replay registry', () => {
    it('covers JA-OBS-001 isolated replay scenario', () => {
      expect(() => assertFsMobilityReplayRegistryComplete()).not.toThrow();
      expect(FS_MOBILITY_REPLAY_SCENARIO_REGISTRY[0].jointAcceptanceId).toBe('JA-OBS-001');
    });

    it.each(FS_MOBILITY_REPLAY_SCENARIO_REGISTRY)(
      '$scenarioId lists existing automated test paths',
      (scenario) => {
        for (const testPath of scenario.relatedAutomatedTests) {
          expect(existsSync(resolve(repoRoot, testPath))).toBe(true);
        }
      },
    );
  });

  describe('CAT-03 production org guard', () => {
    it('rejects production F.S Mobility org for mutations', () => {
      expect(() => assertOrganizationSafeForHarnessMutation(FS_MOBILITY_PRODUCTION_ORG_ID)).toThrow(
        /CAT-03|production F\.S Mobility/i,
      );
    });

    it('allows default isolated test org id', () => {
      expect(() => assertOrganizationSafeForHarnessMutation('org-sub-p2-joint-acceptance-isolated')).not.toThrow();
    });
  });

  describe('STRIPE_TEST_ADMISSION_REQUIRED gate', () => {
    const baseEnv = {
      STRIPE_SECRET_KEY: 'sk_test_joint_fixture',
      [STRIPE_TEST_MODE_WRITE_ENV]: '1',
    } as NodeJS.ProcessEnv;

    it('denies test admission without STRIPE_TEST_ADMISSION', () => {
      const admission = resolveStripeTestAdmission(baseEnv);
      expect(admission.authorized).toBe(false);
    });

    it('refuses execute without test admission even when write flag set', () => {
      expect(() => assertExecuteModeJointAuthorization(baseEnv)).toThrow(/admission|STRIPE_TEST_ADMISSION/i);
    });

    it('buildJointAdmissionEvidence marks T3 ineligible without admission', () => {
      const evidence = buildJointAdmissionEvidence('plan', 0, baseEnv);
      expect(evidence.t3FinancialTruthEligible).toBe(false);
      expect(evidence.cat03ExecuteEligible).toBe(false);
    });
  });

  describe('harness runner (stub — no live Stripe)', () => {
    it('plan mode produces sealed bundle without network I/O', async () => {
      const subPort = new NoopJointAcceptanceNetworkPort();
      const stiPort = new NoopStripeTestModeCertNetworkPort();
      const env = { STRIPE_SECRET_KEY: 'sk_test_plan_joint' } as NodeJS.ProcessEnv;

      const { bundle } = await runJointAcceptanceHarness({
        runMode: 'plan',
        env,
        networkPort: subPort,
        stiNetworkPort: stiPort,
      });

      expect(bundle.schema).toBe(JOINT_ACCEPTANCE_EVIDENCE_SCHEMA);
      expect(bundle.stiStripeTestModeCert?.scenarios).toHaveLength(10);
      expect(bundle.subObsScenarios).toHaveLength(1);
      expect(bundle.admission.liveStripeCallsAttempted).toBe(0);
      expect(subPort.attemptedOutboundCalls).toBe(0);
      expect(stiPort.attemptedOutboundCalls).toBe(0);
      expect(evaluateT3FinancialTruthClosure(bundle)).toBe(false);
      expect(bundle.evidenceSha256).toMatch(/^[a-f0-9]{64}$/);
    });

    it('execute without admission does not invoke network ports', async () => {
      const subPort = new NoopJointAcceptanceNetworkPort();
      await expect(
        runJointAcceptanceHarness({
          runMode: 'execute',
          env: { STRIPE_SECRET_KEY: 'sk_test_exec_denied' } as NodeJS.ProcessEnv,
          networkPort: subPort,
        }),
      ).rejects.toThrow(/admission|refused|denied/i);
      expect(subPort.attemptedOutboundCalls).toBe(0);
    });

    it('execute with admission + write auth stays live-not-automated (stub port bookkeeping only)', async () => {
      const subPort = new NoopJointAcceptanceNetworkPort();
      const stiPort = new NoopStripeTestModeCertNetworkPort();
      const env = {
        STRIPE_SECRET_KEY: 'sk_test_exec_ok_joint',
        [STRIPE_TEST_MODE_WRITE_ENV]: 'owner-authorized',
        [STRIPE_TEST_ADMISSION_ENV]: 'owner-t3-admitted',
        [JOINT_ACCEPTANCE_ISOLATED_TEST_ORG_ENV]: 'org-isolated-fixture-052',
      } as NodeJS.ProcessEnv;

      const { bundle } = await runJointAcceptanceHarness({
        runMode: 'execute',
        env,
        networkPort: subPort,
        stiNetworkPort: stiPort,
      });

      expect(bundle.admission.testAdmissionAuthorized).toBe(true);
      expect(bundle.admission.stripeWriteAuthorized).toBe(true);
      expect(bundle.subObsScenarios[0].status).toBe('LIVE_NOT_AUTOMATED');
      expect(subPort.attemptedOutboundCalls).toBe(1);
      expect(stiPort.attemptedOutboundCalls).toBe(0);
      expect(evaluateT3FinancialTruthClosure(bundle)).toBe(true);
    });

    it('cannot pass CAT-03/T3 closure on plan mode stub alone', async () => {
      const { bundle } = await runJointAcceptanceHarness({
        runMode: 'plan',
        env: {} as NodeJS.ProcessEnv,
        networkPort: new NoopJointAcceptanceNetworkPort(),
        stiNetworkPort: new NoopStripeTestModeCertNetworkPort(),
      });
      expect(evaluateT3FinancialTruthClosure(bundle)).toBe(false);
      expect(bundle.admission.admissionGate).toBe('STRIPE_TEST_ADMISSION_REQUIRED');
    });
  });
});