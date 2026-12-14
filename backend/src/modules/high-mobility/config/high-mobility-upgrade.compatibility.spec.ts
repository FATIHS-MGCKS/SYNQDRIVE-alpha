import type { HmAppConfig, HmDualAppConfig } from '@config/high-mobility.config';
import {
  resolveHmFleetRestApp,
  resolveHmOAuthApp,
  resolveHmWebhookApp,
} from './high-mobility-app-resolution';
import { assessSingleAppFeasibility, validateHmDualAppConfig } from './high-mobility-config.contract';

const app = (partial: Partial<HmAppConfig>): HmAppConfig =>
  ({
    env: 'sandbox',
    envExplicit: true,
    apiBaseUrl: 'https://sandbox.api.high-mobility.com',
    tokenUrl: 'https://sandbox.api.high-mobility.com/access_tokens',
    clientId: '',
    clientSecret: '',
    webhookSecret: '',
    requestTimeoutMs: 15_000,
    maxRetries: 2,
    mqtt: {} as HmAppConfig['mqtt'],
    oauthReady: false,
    mqttReady: false,
    ...partial,
  }) as HmAppConfig;

describe('HM P2-D upgrade compatibility', () => {
  const legacyDual: HmDualAppConfig = {
    healthApp: app({
      clientId: 'h',
      clientSecret: 'hs',
      oauthReady: true,
      webhookSecret: 'wh',
    }),
    telemetryApp: app({
      clientId: 't',
      clientSecret: 'ts',
      oauthReady: true,
      webhookSecret: 'wt',
    }),
    unifiedApp: null,
  };

  const unifiedDual: HmDualAppConfig = {
    ...legacyDual,
    unifiedApp: app({
      clientId: 'u',
      clientSecret: 'us',
      oauthReady: true,
      webhookSecret: 'wu',
      apiBaseUrl: 'https://sandbox.api.high-mobility.com/v1',
    }),
  };

  it('uses unified OAuth for both containers when HM_APP is configured', () => {
    expect(resolveHmOAuthApp(unifiedDual, 'healthApp').clientId).toBe('u');
    expect(resolveHmOAuthApp(unifiedDual, 'telemetryApp').clientId).toBe('u');
    expect(assessSingleAppFeasibility(unifiedDual).verdict).toBe('PASS');
  });

  it('keeps per-container webhook secrets when present (no downgrade)', () => {
    expect(resolveHmWebhookApp(unifiedDual, 'healthApp').webhookSecret).toBe('wh');
    expect(resolveHmWebhookApp(unifiedDual, 'telemetryApp').webhookSecret).toBe('wt');
  });

  it('falls back to unified webhook secret only when container secret missing', () => {
    const dual: HmDualAppConfig = {
      ...unifiedDual,
      healthApp: app({ ...unifiedDual.healthApp, webhookSecret: '' }),
    };
    expect(resolveHmWebhookApp(dual, 'healthApp').webhookSecret).toBe('wu');
  });

  it('preserves legacy dual OAuth feasibility CONDITIONAL', () => {
    expect(assessSingleAppFeasibility(legacyDual).verdict).toBe('CONDITIONAL');
  });

  it('routes fleet REST through unified host when unified OAuth active', () => {
    const rest = resolveHmFleetRestApp(unifiedDual, 'healthFleet');
    expect(rest.clientId).toBe('u');
    expect(rest.apiBaseUrl).toContain('sandbox.api.high-mobility.com');
  });

  it('flags dual ENV conflict as critical validation issue', () => {
    const conflict: HmDualAppConfig = {
      healthApp: app({
        env: 'live',
        apiBaseUrl: 'https://api.high-mobility.com',
        clientId: 'h',
        clientSecret: 'x',
        oauthReady: true,
      }),
      telemetryApp: app({
        env: 'sandbox',
        clientId: 't',
        clientSecret: 'y',
        oauthReady: true,
      }),
      unifiedApp: null,
    };
    const issues = validateHmDualAppConfig(conflict, { nodeEnv: 'development' });
    expect(issues.some((i) => i.code === 'DUAL_APP_ENV_CONFLICT')).toBe(true);
    expect(assessSingleAppFeasibility(conflict).verdict).toBe('FAIL');
  });
});