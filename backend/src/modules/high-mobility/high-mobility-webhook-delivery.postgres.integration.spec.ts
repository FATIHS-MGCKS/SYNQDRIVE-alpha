/**
 * HM-P2 P2-B: webhook delivery idempotency (HM-F-026) — disposable PostgreSQL.
 */
import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { HighMobilityAppConfigService } from './high-mobility-app-config.service';
import { HighMobilityWebhookDeliveryService } from './high-mobility-webhook-delivery.service';
import { HighMobilityWebhookService } from './high-mobility-webhook.service';

const LIVE = process.env.HM_P2B_WEBHOOK_DELIVERY_POSTGRES === '1';

describe('HM webhook delivery inbox (PostgreSQL)', () => {
  if (!LIVE) {
    it('skipped — set HM_P2B_WEBHOOK_DELIVERY_POSTGRES=1', () => {
      expect(true).toBe(true);
    });
    return;
  }

  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('deduplicates identical X-HM-Delivery per app container', async () => {
    const delivery = new HighMobilityWebhookDeliveryService(prisma as any);
    const deliveryId = `test-${randomUUID()}`;
    const first = await delivery.claimDelivery(deliveryId, 'healthApp', {
      eventType: 'fleet_clearance.approved',
    });
    const second = await delivery.claimDelivery(deliveryId, 'healthApp', {
      eventType: 'fleet_clearance.approved',
    });
    expect(first).toBe('claimed');
    expect(second).toBe('duplicate');

    const rows = await prisma.highMobilityWebhookDelivery.count({
      where: { deliveryId },
    });
    expect(rows).toBe(1);
  });

  it('ingestWebhook skips side effects on duplicate delivery', async () => {
    const vin = `HM${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const hmId = randomUUID();
    await prisma.highMobilityVehicle.create({
      data: {
        id: hmId,
        vin,
        brand: 'BMW',
        packageType: 'HEALTH',
        sourceMode: 'HM_ONLY',
        clearanceStatus: 'DRAFT',
        appContainerType: 'HM_HEALTH_APP',
      },
    });

    const hmConfig = {
      healthApp: { oauthReady: false, mqttReady: false, webhookSecret: '' },
      telemetryApp: { oauthReady: false, mqttReady: false, webhookSecret: '' },
      unifiedApp: null,
      snapshot: () => ({}),
    } as unknown as HighMobilityAppConfigService;

    const deliveryService = new HighMobilityWebhookDeliveryService(prisma as any);
    const service = new HighMobilityWebhookService(
      prisma as any,
      hmConfig,
      {
        refreshAllSignalGroupsIfHmHealthLinked: jest.fn().mockResolvedValue(undefined),
      } as any,
      { recordHmConsent: jest.fn(), revokeByProvider: jest.fn() } as any,
      { record: jest.fn() } as any,
      deliveryService,
    );

    const payload = {
      vehicle: { vin },
      event: { type: 'fleet_clearance_changed', action: 'approved' },
    };
    const deliveryId = `ingest-${randomUUID()}`;

    const first = await service.ingestWebhook(payload, {
      appContainer: 'healthApp',
      deliveryId,
    });
    const second = await service.ingestWebhook(payload, {
      appContainer: 'healthApp',
      deliveryId,
    });
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);

    const historyCount = await prisma.highMobilityStatusHistory.count({
      where: { highMobilityVehicleId: hmId },
    });
    expect(historyCount).toBe(1);

    const updated = await prisma.highMobilityVehicle.findUnique({ where: { id: hmId } });
    expect(updated?.clearanceStatus).toBe('APPROVED');
  });
});