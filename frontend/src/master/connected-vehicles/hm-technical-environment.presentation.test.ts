import { describe, expect, it } from 'vitest';
import { buildHmTechnicalEnvironmentView, redactHmIdentifier } from './hm-technical-environment.presentation';

describe('hm-technical-environment.presentation', () => {
  it('redacts long identifiers', () => {
    expect(redactHmIdentifier('app-live-vehicle-health-001')).toMatch(/^app-••••/);
  });

  it('builds redacted technical environment view', () => {
    const view = buildHmTechnicalEnvironmentView({
      environment: 'sandbox',
      applicationId: 'hm-app-abcdefgh',
      consumerGroup: 'synqdrive-hm-consumer',
      connectionState: 'CONNECTED',
      lastConnectedAt: null,
      lastMessageAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
      mqttEnabled: true,
      certConfigured: true,
      updatedAt: new Date().toISOString(),
    });
    expect(view?.applicationIdRedacted).not.toContain('hm-app-abcdefgh');
    expect(view?.environment).toBe('sandbox');
  });
});