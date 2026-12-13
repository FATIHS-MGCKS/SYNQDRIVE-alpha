import { Injectable, Logger } from '@nestjs/common';
import { HmAppContainerType, Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
export type HmWebhookDeliveryClaimResult = 'claimed' | 'duplicate';

export type HmAppContainerKey = 'healthApp' | 'telemetryApp';

@Injectable()
export class HighMobilityWebhookDeliveryService {
  private readonly logger = new Logger(HighMobilityWebhookDeliveryService.name);

  constructor(private readonly prisma: PrismaService) {}

  mapAppContainerKey(key: HmAppContainerKey): HmAppContainerType {
    return key === 'healthApp' ? HmAppContainerType.HM_HEALTH_APP : HmAppContainerType.HM_TELEMETRY_APP;
  }

  async claimDelivery(
    deliveryId: string,
    appContainer: HmAppContainerKey,
    meta: { eventType?: string; payloadSha256?: string },
  ): Promise<HmWebhookDeliveryClaimResult> {
    const trimmed = deliveryId.trim();
    if (!trimmed) {
      return 'claimed';
    }
    try {
      await this.prisma.highMobilityWebhookDelivery.create({
        data: {
          deliveryId: trimmed,
          appContainerType: this.mapAppContainerKey(appContainer),
          eventType: meta.eventType,
          payloadSha256: meta.payloadSha256,
        },
      });
      return 'claimed';
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        this.logger.log(
          `HM webhook duplicate delivery id=${trimmed} app=${appContainer}`,
        );
        return 'duplicate';
      }
      throw error;
    }
  }

  /** Worker recovery: idempotent replay of an already-claimed delivery id. */
  async replayClaimedDelivery(
    deliveryId: string,
    appContainer: HmAppContainerKey,
  ): Promise<'replay_ok' | 'missing'> {
    const trimmed = deliveryId.trim();
    if (!trimmed) return 'missing';
    const row = await this.prisma.highMobilityWebhookDelivery.findFirst({
      where: {
        deliveryId: trimmed,
        appContainerType: this.mapAppContainerKey(appContainer),
      },
    });
    return row ? 'replay_ok' : 'missing';
  }
}