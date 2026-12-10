import {
  resolveHmWebhookDeliveryId,
  resolveHmWebhookSignatureHeader,
} from './high-mobility-webhook-signature.util';

describe('resolveHmWebhookSignatureHeader', () => {
  it('prefers X-HM-Signature-256 over legacy header', () => {
    const value = resolveHmWebhookSignatureHeader({
      'x-hm-signature': 'sha256=legacy',
      'x-hm-signature-256': 'sha256=official',
    });
    expect(value).toBe('sha256=official');
  });
});

describe('resolveHmWebhookDeliveryId', () => {
  it('reads X-HM-Delivery', () => {
    expect(resolveHmWebhookDeliveryId({ 'x-hm-delivery': 'd-1' })).toBe('d-1');
  });
});