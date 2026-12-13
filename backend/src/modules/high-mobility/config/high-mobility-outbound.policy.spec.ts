import type { HmAppConfig } from '@config/high-mobility.config';
import { evaluateHmProviderRestOutbound } from './high-mobility-outbound.policy';

const sandboxApp = (): HmAppConfig =>
  ({
    env: 'sandbox',
    envExplicit: true,
    apiBaseUrl: 'https://sandbox.api.high-mobility.com',
    oauthReady: true,
    mqttReady: false,
  }) as HmAppConfig;

const liveApp = (): HmAppConfig =>
  ({
    env: 'live',
    envExplicit: true,
    apiBaseUrl: 'https://api.high-mobility.com',
    oauthReady: true,
    mqttReady: false,
  }) as HmAppConfig;

describe('high-mobility-outbound.policy', () => {
  const passFeasibility = {
    verdict: 'PASS' as const,
    unifiedAppConfigured: false,
    activeOAuthContainers: ['healthApp' as const],
    rationale: 'ok',
  };

  it('blocks all REST when HM_NO_OUTBOUND_LIVE is enforced', () => {
    const d = evaluateHmProviderRestOutbound(sandboxApp(), 'MUTATION', {
      feasibility: passFeasibility,
      noOutboundLive: true,
    });
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.code).toBe('NO_OUTBOUND_LIVE_ENFORCED');
  });

  it('blocks sandbox ENV with live API host', () => {
    const app = { ...sandboxApp(), apiBaseUrl: 'https://api.high-mobility.com' };
    const d = evaluateHmProviderRestOutbound(app, 'MUTATION', {
      feasibility: passFeasibility,
    });
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.code).toBe('SANDBOX_HOST_MISMATCH');
  });

  it('blocks live mutations outside production by default', () => {
    const d = evaluateHmProviderRestOutbound(liveApp(), 'MUTATION', {
      feasibility: passFeasibility,
      nodeEnv: 'test',
    });
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.code).toBe('LIVE_MUTATION_NON_PRODUCTION');
  });

  it('allows live mutations in production', () => {
    const d = evaluateHmProviderRestOutbound(liveApp(), 'MUTATION', {
      feasibility: passFeasibility,
      nodeEnv: 'production',
    });
    expect(d.allowed).toBe(true);
  });

  it('blocks when feasibility FAIL', () => {
    const d = evaluateHmProviderRestOutbound(liveApp(), 'MUTATION', {
      feasibility: {
        verdict: 'FAIL',
        unifiedAppConfigured: false,
        activeOAuthContainers: ['healthApp', 'telemetryApp'],
        rationale: 'dual env conflict',
      },
      nodeEnv: 'production',
    });
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.code).toBe('FEASIBILITY_FAIL');
  });
});