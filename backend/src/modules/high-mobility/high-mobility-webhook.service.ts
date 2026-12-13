import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { HmWebhookPayloadDto } from './dto/high-mobility.dto';
import { HmSignalUsageService } from './high-mobility-signal-usage.service';
import { HighMobilityAppConfigService } from './high-mobility-app-config.service';
import { extractHmProviderVehicleReference } from './high-mobility-vehicle-reference.util';
import { VehicleProviderConsentService } from '@modules/vehicles/vehicle-provider-consent.service';
import { AuditService } from '@modules/activity-log/audit.service';
import { ActivityAction, ActivityEntity } from '@prisma/client';
import { isVehicleRegistryOperationalActive } from '@modules/vehicle-onboarding/registry/vehicle-registry-operational.util';
import {
  HighMobilityWebhookDeliveryService,
  type HmAppContainerKey,
} from './high-mobility-webhook-delivery.service';
import {
  normalizeHmWebhookPayload,
  type HmNormalizedWebhookPayload,
} from './high-mobility-webhook-payload.parser';
import { isHmWebhookTenantBoundaryViolation } from './high-mobility-webhook-tenant.policy';

export type { HmAppContainerKey };

@Injectable()
export class HighMobilityWebhookService {
  private readonly logger = new Logger(HighMobilityWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly hmConfig: HighMobilityAppConfigService,
    private readonly hmSignalUsage: HmSignalUsageService,
    private readonly providerConsent: VehicleProviderConsentService,
    private readonly audit: AuditService,
    private readonly webhookDelivery: HighMobilityWebhookDeliveryService,
  ) {}

  /**
   * Claim delivery id (when present) then process normalized payload (NC-03.2 / HM-F-026–027).
   */
  async ingestWebhook(
    rawPayload: unknown,
    options: {
      appContainer: HmAppContainerKey;
      deliveryId?: string;
      payloadSha256?: string;
    },
  ): Promise<{ duplicate: boolean }> {
    const normalized = normalizeHmWebhookPayload(rawPayload);
    if (options.deliveryId?.trim()) {
      const claim = await this.webhookDelivery.claimDelivery(
        options.deliveryId,
        options.appContainer,
        {
          eventType: normalized.canonicalEvent,
          payloadSha256: options.payloadSha256,
        },
      );
      if (claim === 'duplicate') {
        return { duplicate: true };
      }
    } else {
      this.logger.warn(
        `HM webhook [${options.appContainer}]: missing X-HM-Delivery — idempotency not enforced (HM-F-026)`,
      );
    }
    await this.processWebhook(normalized, options.appContainer, rawPayload);
    return { duplicate: false };
  }

  /**
   * Verify HMAC-SHA256 webhook signature for a specific app-container.
   *
   * Production behaviour (NODE_ENV=production):
   *   - If the app-container secret is not set, reject with UnauthorizedException.
   *   - If the secret is set but the header is missing or wrong, reject.
   *
   * Non-production behaviour:
   *   - If the secret is not configured, skip verification with a warning.
   *   - If the secret is configured, enforce as normal.
   */
  verifySignature(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    appContainer: HmAppContainerKey = 'healthApp',
  ): void {
    const app = this.hmConfig.webhookAppForContainer(appContainer);
    const secret = app.webhookSecret;
    const isProduction = process.env.NODE_ENV === 'production';
    const outboundCapable = app.oauthReady || app.mqttReady;

    if (!secret) {
      if (isProduction || outboundCapable) {
        this.logger.error(
          `HM webhook [${appContainer}]: secret not configured while HM outbound is or may be active — rejecting`,
        );
        throw new UnauthorizedException(`HM webhook verification not configured for ${appContainer}`);
      }
      this.logger.warn(`HM webhook [${appContainer}]: skipping signature check (degraded / no credentials)`);
      return;
    }

    if (!signatureHeader) {
      throw new UnauthorizedException(`Missing HM webhook signature for ${appContainer}`);
    }

    const expected = 'sha256=' + crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');

    const expectedBuf = Buffer.from(expected);
    const receivedBuf = Buffer.from(signatureHeader);

    if (
      expectedBuf.length !== receivedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      throw new UnauthorizedException(`Invalid HM webhook signature for ${appContainer}`);
    }
  }

  async processWebhook(
    payload: HmWebhookPayloadDto | HmNormalizedWebhookPayload,
    appContainer: HmAppContainerKey = 'healthApp',
    auditPayload: unknown = payload,
  ): Promise<void> {
    const event =
      'canonicalEvent' in payload && payload.canonicalEvent
        ? payload.canonicalEvent
        : payload.event;
    const { vin, vehicleId } = payload;
    this.logger.log(`HM webhook [${appContainer}]: event=${event} vin=${vin} vehicleId=${vehicleId}`);

    // Scope search to the correct app-container type
    const containerFilter =
      appContainer === 'healthApp'
        ? { appContainerType: 'HM_HEALTH_APP' as any }
        : { appContainerType: 'HM_TELEMETRY_APP' as any };

    const hmRecord = await this.prisma.highMobilityVehicle.findFirst({
      where: {
        isActive: true,
        ...containerFilter,
        ...(vin ? { vin } : vehicleId ? { hmVehicleReference: vehicleId } : undefined),
      },
    });

    if (!hmRecord) {
      // Fallback: try without container filter for legacy rows lacking appContainerType
      const fallback = await this.prisma.highMobilityVehicle.findFirst({
        where: vin
          ? { vin, isActive: true }
          : vehicleId
            ? { hmVehicleReference: vehicleId, isActive: true }
            : undefined,
      });
      if (!fallback) {
        this.logger.warn(`HM webhook [${appContainer}]: no matching vehicle for vin=${vin} vehicleId=${vehicleId}`);
        return;
      }
      if (!(await this.assertWebhookTenantBoundary(fallback))) {
        return;
      }
      await this.handleWebhookEvent(fallback, event, vehicleId, appContainer, auditPayload);
      return;
    }

    if (!(await this.assertWebhookTenantBoundary(hmRecord))) {
      return;
    }

    await this.handleWebhookEvent(hmRecord, event, vehicleId, appContainer, auditPayload);
  }

  private async assertWebhookTenantBoundary(hmRecord: {
    id: string;
    organizationId?: string | null;
    synqdriveVehicleId?: string | null;
    vin?: string | null;
  }): Promise<boolean> {
    if (!hmRecord.synqdriveVehicleId || !hmRecord.organizationId) {
      return true;
    }
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: hmRecord.synqdriveVehicleId },
      select: { organizationId: true },
    });
    if (
      isHmWebhookTenantBoundaryViolation(
        hmRecord.organizationId,
        vehicle?.organizationId,
      )
    ) {
      this.logger.warn(
        `HM webhook tenant boundary rejected hmRecord=${hmRecord.id} vin=${hmRecord.vin} ` +
          `hmOrg=${hmRecord.organizationId} vehicleOrg=${vehicle?.organizationId}`,
      );
      return false;
    }
    return true;
  }

  private async handleWebhookEvent(
    hmRecord: any,
    event: string | undefined,
    vehicleId: string | undefined,
    appContainer: HmAppContainerKey,
    payload: unknown,
  ): Promise<void> {
    const oldStatus = hmRecord.clearanceStatus as string;

    switch (event?.toLowerCase()) {
      case 'fleet_clearance.approved':
      case 'vehicle.approved': {
        const providerVehicleReference = extractHmProviderVehicleReference(payload, hmRecord.vin);
        await this.prisma.highMobilityVehicle.update({
          where: { id: hmRecord.id },
          data: {
            clearanceStatus: 'APPROVED' as any,
            clearanceApprovedAt: new Date(),
            clearanceLastCheckedAt: new Date(),
            ...(providerVehicleReference ? { hmVehicleReference: providerVehicleReference } : {}),
          },
        });
        await this.writeHistory(hmRecord.id, 'WEBHOOK_APPROVED', oldStatus, 'APPROVED', payload as any);
        this.logger.log(`HM vehicle ${hmRecord.vin} APPROVED via webhook [${appContainer}]`);

        // Record provider consent when clearance is approved and vehicle is linked
        if (hmRecord.synqdriveVehicleId && hmRecord.organizationId) {
          const linkedVehicle = await this.prisma.vehicle.findUnique({
            where: { id: hmRecord.synqdriveVehicleId },
            select: { registryLifecycle: true },
          });
          if (isVehicleRegistryOperationalActive(linkedVehicle?.registryLifecycle)) {
            void this.providerConsent.recordHmConsent({
              vehicleId: hmRecord.synqdriveVehicleId,
              organizationId: hmRecord.organizationId,
              hmVehicleId: hmRecord.id,
              hmVin: hmRecord.vin,
              appContainerType: hmRecord.appContainerType ?? appContainer,
              proofReference: vehicleId ?? null,
              metadataJson: { event, webhookPayload: payload },
            });
            void this.audit.record({
              action: ActivityAction.APPROVE,
              entity: ActivityEntity.PROVIDER_CONSENT,
              entityId: hmRecord.synqdriveVehicleId,
              description: `HM fleet clearance approved for vehicle ${hmRecord.vin} via ${appContainer}`,
              level: 'INFO',
            });
          }
        }

        // Only trigger health signal poll for Health-APP approvals
        if (appContainer === 'healthApp') {
          void this.hmSignalUsage
            .refreshAllSignalGroupsIfHmHealthLinked(hmRecord.id)
            .catch((e: Error) =>
              this.logger.warn(`Post-approval signal poll failed (${hmRecord.vin}): ${e?.message}`),
            );
        }
        break;
      }
      case 'fleet_clearance.rejected':
      case 'vehicle.rejected': {
        await this.prisma.highMobilityVehicle.update({
          where: { id: hmRecord.id },
          data: { clearanceStatus: 'REJECTED' as any, clearanceLastCheckedAt: new Date() },
        });
        await this.writeHistory(hmRecord.id, 'WEBHOOK_REJECTED', oldStatus, 'REJECTED', payload as any);
        break;
      }
      case 'fleet_clearance.revoked':
      case 'vehicle.revoked': {
        await this.prisma.highMobilityVehicle.update({
          where: { id: hmRecord.id },
          data: { clearanceStatus: 'REVOKED' as any, clearanceLastCheckedAt: new Date() },
        });
        await this.writeHistory(hmRecord.id, 'WEBHOOK_REVOKED', oldStatus, 'REVOKED', payload as any);
        if (hmRecord.synqdriveVehicleId) {
          void this.providerConsent.revokeByProvider({
            vehicleId: hmRecord.synqdriveVehicleId,
            provider: 'HIGH_MOBILITY',
            reason: `HM fleet clearance revoked via webhook event: ${event}`,
          });
        }
        break;
      }
      default:
        this.logger.warn(`HM webhook [${appContainer}]: unhandled event "${event}"`);
        await this.writeHistory(
          hmRecord.id,
          `WEBHOOK_${event?.toUpperCase() ?? 'UNKNOWN'}`,
          oldStatus,
          oldStatus,
          payload as any,
        );
    }
  }

  private async writeHistory(
    hmVehicleId: string,
    eventType: string,
    oldStatus: string | null,
    newStatus: string | null,
    payload: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.prisma.highMobilityStatusHistory.create({
        data: {
          highMobilityVehicleId: hmVehicleId,
          eventType,
          oldStatus,
          newStatus,
          payloadJson: payload as Prisma.InputJsonValue,
        },
      });
    } catch (err: any) {
      this.logger.warn(`Failed to write webhook history: ${err?.message}`);
    }
  }
}
