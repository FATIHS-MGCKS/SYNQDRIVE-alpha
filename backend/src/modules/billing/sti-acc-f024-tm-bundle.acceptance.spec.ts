import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  JA_STI_SCENARIO_IDS,
  STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.constants';
import {
  STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY,
  assertRegistryCoversMandatoryJaStiScenarios,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.scenario-registry';
import {
  assertExecuteModeWriteAuthorization,
  buildAuthorizationEvidence,
  validateStripeTestModeHarnessConfig,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.authorization';
import {
  resolveStripeTestModeWriteAuthorization,
  STRIPE_TEST_MODE_WRITE_ENV,
} from './stripe-sandbox.fixture.util';
import {
  runStripeTestModeCertification,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.harness.runner';
import {
  serializeEvidenceBundleJson,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.evidence.serializer';
import {
  NoopStripeTestModeCertNetworkPort,
} from '../../../scripts/cert/stripe-test-mode/stripe-test-mode-cert.network-port';

const repoRoot = resolve(__dirname, '../../../../');

describe('STI-P2-PR-024 ACC-F024-TM-BUNDLE', () => {
  describe('registry completeness (JA-STI-01..10)', () => {
    it('covers all mandatory JA-STI scenarios', () => {
      expect(() => assertRegistryCoversMandatoryJaStiScenarios()).not.toThrow();
      expect(STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY.map((s) => s.scenarioId)).toEqual([
        ...JA_STI_SCENARIO_IDS,
      ]);
    });

    it.each(STRIPE_TEST_MODE_CERT_SCENARIO_REGISTRY)(
      '$scenarioId references existing automated tests when listed',
      (scenario) => {
        for (const testPath of scenario.relatedAutomatedTests) {
          expect(existsSync(resolve(repoRoot, testPath))).toBe(true);
        }
        expect(scenario.plannedSteps.length).toBeGreaterThan(0);
      },
    );
  });

  describe('authorization gate behavior', () => {
    const baseEnv = {
      STRIPE_SECRET_KEY: 'sk_test_gate_fixture',
      [STRIPE_TEST_MODE_WRITE_ENV]: '',
    } as NodeJS.ProcessEnv;

    it('denies write authorization without STRIPE_TEST_MODE_WRITE', () => {
      const auth = resolveStripeTestModeWriteAuthorization(baseEnv);
      expect(auth.authorized).toBe(false);
    });

    it('denies sk_live_* even when write flag set', () => {
      const auth = resolveStripeTestModeWriteAuthorization({
        ...baseEnv,
        STRIPE_SECRET_KEY: 'sk_live_forbidden',
        [STRIPE_TEST_MODE_WRITE_ENV]: '1',
      });
      expect(auth.authorized).toBe(false);
      expect(auth.denialReason).toMatch(/live/i);
    });

    it('allows affirmative write flag with sk_test_*', () => {
      const auth = resolveStripeTestModeWriteAuthorization({
        ...baseEnv,
        [STRIPE_TEST_MODE_WRITE_ENV]: 'owner-authorized',
      });
      expect(auth.authorized).toBe(true);
    });

    it('refuses execute mode without write authorization', () => {
      expect(() => assertExecuteModeWriteAuthorization(baseEnv)).toThrow(/refused|denied/i);
    });
  });

  describe('evidence bundle serializer + harness runner', () => {
    it('plan mode produces sealed bundle without Stripe network', async () => {
      const port = new NoopStripeTestModeCertNetworkPort();
      const env = { STRIPE_SECRET_KEY: 'sk_test_plan' } as NodeJS.ProcessEnv;

      const { bundle } = await runStripeTestModeCertification({
        runMode: 'plan',
        env,
        networkPort: port,
      });

      expect(bundle.schema).toBe(STRIPE_TEST_MODE_CERT_EVIDENCE_SCHEMA);
      expect(bundle.scenarios).toHaveLength(10);
      expect(bundle.summary.planned).toBe(10);
      expect(bundle.authorization.writeAuthorized).toBe(false);
      expect(bundle.authorization.liveStripeCallsAttempted).toBe(0);
      expect(port.attemptedOutboundCalls).toBe(0);
      expect(bundle.evidenceSha256).toMatch(/^[a-f0-9]{64}$/);

      const json = serializeEvidenceBundleJson(bundle);
      expect(json).toContain('JA-STI-01');
      expect(json).not.toContain('sk_test_plan');
    });

    it('execute mode without auth does not invoke network port', async () => {
      const port = new NoopStripeTestModeCertNetworkPort();
      await expect(
        runStripeTestModeCertification({
          runMode: 'execute',
          env: { STRIPE_SECRET_KEY: 'sk_test_exec' } as NodeJS.ProcessEnv,
          networkPort: port,
        }),
      ).rejects.toThrow(/refused|authorization|denied/i);
      expect(port.attemptedOutboundCalls).toBe(0);
    });

    it('execute with write auth stays live-not-automated with zero port calls', async () => {
      const port = new NoopStripeTestModeCertNetworkPort();
      const env = {
        STRIPE_SECRET_KEY: 'sk_test_exec_ok',
        [STRIPE_TEST_MODE_WRITE_ENV]: '1',
      } as NodeJS.ProcessEnv;

      const { bundle } = await runStripeTestModeCertification({
        runMode: 'execute',
        env,
        networkPort: port,
      });

      expect(bundle.authorization.writeAuthorized).toBe(true);
      expect(bundle.summary.liveNotAutomated).toBe(10);
      expect(port.attemptedOutboundCalls).toBe(0);
    });

    it('validate-config rejects sk_live_*', () => {
      const validation = validateStripeTestModeHarnessConfig({
        STRIPE_SECRET_KEY: 'sk_live_nope',
      } as NodeJS.ProcessEnv);
      expect(validation.ok).toBe(false);
    });

    it('buildAuthorizationEvidence marks live execution ineligible without write auth', () => {
      const auth = buildAuthorizationEvidence('execute', 0, {
        STRIPE_SECRET_KEY: 'sk_test_x',
      } as NodeJS.ProcessEnv);
      expect(auth.liveExecutionEligible).toBe(false);
      expect(auth.writeAuthorized).toBe(false);
    });
  });
});