import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { HighMobilityAppConfigService } from './high-mobility-app-config.service';
import {
  assessSingleAppFeasibility,
  type HmConfigIssue,
  validateHmDualAppConfig,
} from './config/high-mobility-config.contract';

@Injectable()
export class HighMobilityRuntimeGuardService implements OnModuleInit {
  private readonly logger = new Logger(HighMobilityRuntimeGuardService.name);
  private lastIssues: HmConfigIssue[] = [];

  constructor(private readonly hmConfig: HighMobilityAppConfigService) {}

  onModuleInit(): void {
    this.lastIssues = validateHmDualAppConfig(this.hmConfig.snapshot(), {
      nodeEnv: process.env.NODE_ENV,
    });
    const feasibility = assessSingleAppFeasibility(this.hmConfig.snapshot());

    for (const issue of this.lastIssues) {
      const line = `[${issue.severity}] ${issue.code}: ${issue.message}`;
      if (issue.severity === 'critical') {
        this.logger.error(line);
      } else if (issue.severity === 'warning') {
        this.logger.warn(line);
      } else {
        this.logger.log(line);
      }
    }

    this.logger.log(
      `HM single-app feasibility gate: ${feasibility.verdict} — ${feasibility.rationale}`,
    );

    if (feasibility.verdict === 'FAIL') {
      const msg = 'HM single-app feasibility gate FAILED — resolve dual-app ENV conflict before HM-P2+ outbound work.';
      if (process.env.HM_CONFIG_VALIDATION_FAIL_CLOSED === '1') {
        throw new Error(msg);
      }
      this.logger.error(msg);
    }

    const critical = this.lastIssues.filter((i) => i.severity === 'critical');
    if (critical.length > 0 && process.env.HM_CONFIG_VALIDATION_FAIL_CLOSED === '1') {
      throw new Error(
        `HM config validation fail-closed: ${critical.map((c) => c.code).join(', ')}`,
      );
    }
  }

  getLastIssues(): HmConfigIssue[] {
    return [...this.lastIssues];
  }
}