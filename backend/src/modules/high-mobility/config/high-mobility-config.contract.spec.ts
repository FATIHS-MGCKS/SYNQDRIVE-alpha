import type { HmAppConfig, HmDualAppConfig } from '@config/high-mobility.config';
import {
  assessSingleAppFeasibility,
  validateHmDualAppConfig,
} from './high-mobility-config.contract';

function baseApp(overrides: Partial<HmAppConfig> = {}): HmAppConfig {
  return {
    env: 'sandbox',
    envExplicit: true,
    apiBaseUrl: 'https://sandbox.api.high-mobility.com',
    tokenUrl: 'https://sandbox.api.high-mobility.com/access_tokens',
    clientId: '',
    clientSecret: '',
    webhookSecret: '',
    requestTimeoutMs: 15_000,
    maxRetries: 2,
    mqtt: {
      enabled: false,
      host: 'mqtt-v2.high-mobility.com',
      port: 8883,
      appId: '',
      topic: '',
      caCertPath: '',
      clientCertPath: '',
      clientKeyPath: '',
      clientId: '',
      consumerGroup: 'synqdrive-test',
      disableCleanSession: true,
      reconnectPeriodMs: 5_000,
      connectTimeoutMs: 30_000,
      qos: 1,
      protocolVersion: 5,
    },
    oauthReady: false,
    mqttReady: false,
    ...overrides,
  };
}

function dual(partial: Partial<HmDualAppConfig>): HmDualAppConfig {
  return {
    healthApp: baseApp(),
    telemetryApp: baseApp(),
    unifiedApp: null,
    ...partial,
  };
}

describe('HM P2-A config contract', () => {
  it('passes single-app feasibility when no OAuth is configured', () => {
    const result = assessSingleAppFeasibility(dual({}));
    expect(result.verdict).toBe('PASS');
  });

  it('fails feasibility when dual OAuth uses conflicting ENV', () => {
    const result = assessSingleAppFeasibility(
      dual({
        healthApp: baseApp({
          oauthReady: true,
          clientId: 'h',
          clientSecret: 's',
          env: 'live',
          apiBaseUrl: 'https://api.high-mobility.com',
        }),
        telemetryApp: baseApp({
          oauthReady: true,
          clientId: 't',
          clientSecret: 's',
          env: 'sandbox',
          apiBaseUrl: 'https://sandbox.api.high-mobility.com',
        }),
      }),
    );
    expect(result.verdict).toBe('FAIL');
  });

  it('flags implicit live default when ENV unset and outbound capable', () => {
    const issues = validateHmDualAppConfig(
      dual({
        healthApp: baseApp({
          env: 'live',
          envExplicit: true,
          oauthReady: true,
          clientId: 'c',
          clientSecret: 's',
          apiBaseUrl: 'https://api.high-mobility.com',
        }),
      }),
      { nodeEnv: 'test' },
    );
    expect(issues.some((i) => i.code === 'ENV_IMPLICIT_LIVE_DEFAULT')).toBe(false);
    const issuesUnset = validateHmDualAppConfig(
      dual({
        healthApp: baseApp({
          env: 'live',
          envExplicit: false,
          oauthReady: true,
          clientId: 'c',
          clientSecret: 's',
          apiBaseUrl: 'https://api.high-mobility.com',
        }),
      }),
      { nodeEnv: 'development' },
    );
    expect(issuesUnset.some((i) => i.code === 'ENV_IMPLICIT_LIVE_DEFAULT')).toBe(true);
  });

  it('rejects sandbox HM credentials on production NODE_ENV', () => {
    const issues = validateHmDualAppConfig(
      dual({
        telemetryApp: baseApp({
          env: 'sandbox',
          oauthReady: true,
          clientId: 'x',
          clientSecret: 'y',
        }),
      }),
      { nodeEnv: 'production' },
    );
    expect(issues.some((i) => i.code === 'SANDBOX_CREDENTIALS_ON_PRODUCTION_NODE')).toBe(true);
  });

  it('passes unified HM_APP feasibility gate', () => {
    const result = assessSingleAppFeasibility(
      dual({
        unifiedApp: baseApp({
          oauthReady: true,
          clientId: 'unified',
          clientSecret: 'secret',
          env: 'sandbox',
        }),
      }),
    );
    expect(result.verdict).toBe('PASS');
    expect(result.unifiedAppConfigured).toBe(true);
  });
});