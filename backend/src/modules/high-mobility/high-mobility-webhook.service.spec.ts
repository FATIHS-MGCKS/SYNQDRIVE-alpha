import { UnauthorizedException } from '@nestjs/common';
import { HighMobilityWebhookService } from './high-mobility-webhook.service';
import type { HmAppConfig } from '@config/high-mobility.config';

function app(partial: Partial<HmAppConfig>): HmAppConfig {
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
    mqtt: {} as HmAppConfig['mqtt'],
    oauthReady: false,
    mqttReady: false,
    ...partial,
  };
}

describe('HighMobilityWebhookService.verifySignature', () => {
  const hmConfig = {
    healthApp: app({}),
    telemetryApp: app({}),
  } as any;

  const service = new HighMobilityWebhookService(
    {} as any,
    hmConfig,
    {} as any,
    {} as any,
    {} as any,
    { claimDelivery: jest.fn().mockResolvedValue('claimed') } as any,
  );

  it('allows missing secret only when outbound is not configured', () => {
    expect(() =>
      service.verifySignature(Buffer.from('{}'), undefined, 'healthApp'),
    ).not.toThrow();
  });

  it('rejects missing secret when OAuth is configured (HM-F-008)', () => {
    hmConfig.healthApp = app({
      oauthReady: true,
      clientId: 'c',
      clientSecret: 's',
      webhookSecret: '',
    });
    expect(() =>
      service.verifySignature(Buffer.from('{}'), undefined, 'healthApp'),
    ).toThrow(UnauthorizedException);
  });
});