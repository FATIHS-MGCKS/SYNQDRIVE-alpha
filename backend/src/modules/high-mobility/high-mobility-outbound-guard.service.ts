import { Injectable, Logger } from '@nestjs/common';
import { HighMobilityAppConfigService } from './high-mobility-app-config.service';
import {
  evaluateHmProviderRestOutbound,
  type HmOutboundDecision,
  type HmProviderRestKind,
} from './config/high-mobility-outbound.policy';
import type { HmAppConfig } from '@config/high-mobility.config';

/**
 * NC-05 / P2-C — central guard before HM provider REST side effects.
 */
@Injectable()
export class HighMobilityOutboundGuardService {
  private readonly logger = new Logger(HighMobilityOutboundGuardService.name);

  constructor(private readonly hmConfig: HighMobilityAppConfigService) {}

  evaluateRest(app: HmAppConfig, kind: HmProviderRestKind): HmOutboundDecision {
    return evaluateHmProviderRestOutbound(app, kind, {
      feasibility: this.hmConfig.assessSingleAppFeasibility(),
      nodeEnv: process.env.NODE_ENV,
    });
  }

  /**
   * @returns true when the provider call may proceed
   */
  assertRestAllowed(app: HmAppConfig, kind: HmProviderRestKind, context: string): boolean {
    const decision = this.evaluateRest(app, kind);
    if (decision.allowed) return true;
    this.logger.warn(
      `HM outbound blocked [${context}] code=${decision.code}: ${decision.message}`,
    );
    return false;
  }
}