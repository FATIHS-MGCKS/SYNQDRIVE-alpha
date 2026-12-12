import {
  Controller,
  Post,
  Req,
  RawBodyRequest,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';
import * as crypto from 'crypto';
import { HighMobilityWebhookService } from './high-mobility-webhook.service';
import {
  resolveHmWebhookDeliveryId,
  resolveHmWebhookSignatureHeader,
} from './high-mobility-webhook-signature.util';

/** Public webhook endpoints — no RolesGuard; signatures verified per app-container secret */
@Controller('integrations/high-mobility')
export class HighMobilityWebhookController {
  private readonly logger = new Logger(HighMobilityWebhookController.name);

  constructor(private readonly webhookService: HighMobilityWebhookService) {}

  private async dispatch(
    req: RawBodyRequest<Request>,
    appContainer: 'healthApp' | 'telemetryApp',
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body));
    const headers = req.headers as Record<string, string | string[] | undefined>;
    const signature = resolveHmWebhookSignatureHeader(headers);
    const deliveryId = resolveHmWebhookDeliveryId(headers);
    this.webhookService.verifySignature(rawBody, signature, appContainer);
    const payloadSha256 = crypto.createHash('sha256').update(rawBody).digest('hex');
    const result = await this.webhookService.ingestWebhook(req.body, {
      appContainer,
      deliveryId,
      payloadSha256,
    });
    return { received: true, duplicate: result.duplicate };
  }

  /**
   * POST /api/v1/integrations/high-mobility/webhook
   * Legacy single-path webhook — routes to HM Health-APP by default.
   * Kept for backward compatibility; new setups should use /webhook/health or /webhook/telemetry.
   */
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(@Req() req: RawBodyRequest<Request>) {
    return this.dispatch(req, 'healthApp');
  }

  /**
   * POST /api/v1/integrations/high-mobility/webhook/health
   * HM Health-APP specific webhook endpoint.
   * Verified with HM_HEALTH_APP_WEBHOOK_SECRET.
   */
  @Post('webhook/health')
  @HttpCode(HttpStatus.OK)
  async handleHealthAppWebhook(@Req() req: RawBodyRequest<Request>) {
    return this.dispatch(req, 'healthApp');
  }

  /**
   * POST /api/v1/integrations/high-mobility/webhook/telemetry
   * HM Telemetry-APP specific webhook endpoint.
   * Verified with HM_TELEMETRY_APP_WEBHOOK_SECRET.
   */
  @Post('webhook/telemetry')
  @HttpCode(HttpStatus.OK)
  async handleTelemetryAppWebhook(@Req() req: RawBodyRequest<Request>) {
    return this.dispatch(req, 'telemetryApp');
  }
}
