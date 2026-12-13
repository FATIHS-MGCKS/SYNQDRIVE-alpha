import { HighMobilityWebhookDeliveryService } from './high-mobility-webhook-delivery.service';

describe('HighMobilityWebhookDeliveryService recovery', () => {
  it('replayClaimedDelivery returns replay_ok when inbox row exists', async () => {
    const prisma = {
      highMobilityWebhookDelivery: {
        findFirst: jest.fn().mockResolvedValue({ id: 'row-1' }),
      },
    };
    const svc = new HighMobilityWebhookDeliveryService(prisma as any);
    await expect(svc.replayClaimedDelivery('delivery-1', 'healthApp')).resolves.toBe(
      'replay_ok',
    );
  });

  it('replayClaimedDelivery returns missing when inbox row absent', async () => {
    const prisma = {
      highMobilityWebhookDelivery: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const svc = new HighMobilityWebhookDeliveryService(prisma as any);
    await expect(svc.replayClaimedDelivery('delivery-2', 'healthApp')).resolves.toBe(
      'missing',
    );
  });
});