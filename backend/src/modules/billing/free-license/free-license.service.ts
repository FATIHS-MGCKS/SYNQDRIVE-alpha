import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { mapGrantRowToSnapshot, type FreeLicenseGrantSnapshot } from './free-license-audit.entity';
import { FreeLicenseExpiryService } from './free-license-expiry.service';
import { FreeLicensePersistenceService } from './free-license.persistence';
import {
  assertFreeLicenseDoesNotMutatePaidContract,
  evaluateFreeLicenseGrantPolicy,
  FREE_LICENSE_DENY_CODE,
} from './opd02-free-license.pure';
import { isOpd02FreeLicenseGovernanceActive } from './opd02-free-license.registry';

export interface GrantFreeLicenseCommand {
  organizationId: string;
  targetOrganizationId: string;
  actorUserId: string;
  productKeys: string[];
  justification: string;
  validFrom?: Date;
  validTo?: Date | null;
  ownerApprovalReference?: string | null;
}

export interface RevokeFreeLicenseCommand {
  organizationId: string;
  grantId: string;
  actorUserId: string;
  reason: string;
}

@Injectable()
export class FreeLicenseService {
  private readonly logger = new Logger(FreeLicenseService.name);

  constructor(
    private readonly persistence: FreeLicensePersistenceService,
    private readonly expiry: FreeLicenseExpiryService,
  ) {}

  isFeatureActive(env: NodeJS.ProcessEnv = process.env): boolean {
    return isOpd02FreeLicenseGovernanceActive(env);
  }

  async grant(command: GrantFreeLicenseCommand): Promise<{
    grant: FreeLicenseGrantSnapshot;
    auditId: string;
  }> {
    if (!this.isFeatureActive()) {
      throw new ServiceUnavailableException({
        code: FREE_LICENSE_DENY_CODE.FEATURE_DISABLED,
        message: 'OPD-02 free-license governance is disabled',
      });
    }

    await this.expiry.expireDueGrants({
      organizationId: command.targetOrganizationId,
      asOf: command.validFrom ?? new Date(),
    });

    const validFrom = command.validFrom ?? new Date();
    const validTo =
      command.validTo === undefined ? null : command.validTo;

    const policy = evaluateFreeLicenseGrantPolicy({
      actorUserId: command.actorUserId,
      organizationId: command.organizationId,
      targetOrganizationId: command.targetOrganizationId,
      productKeys: command.productKeys,
      justification: command.justification,
      validFrom,
      validTo,
      ownerApprovalReference: command.ownerApprovalReference ?? null,
    });

    if (!policy.allowed) {
      throw new ForbiddenException({
        code: policy.code,
        message: policy.message,
      });
    }

    assertFreeLicenseDoesNotMutatePaidContract();

    try {
      const { grant, audit } = await this.persistence.insertGrantWithAudit({
        organizationId: command.targetOrganizationId,
        productKeys: command.productKeys,
        grantedByUserId: command.actorUserId,
        justification: command.justification.trim(),
        validFrom,
        validTo,
        ownerApprovalReference: command.ownerApprovalReference?.trim() ?? null,
      });

      return {
        grant: mapGrantRowToSnapshot(grant),
        auditId: audit.id,
      };
    } catch (error) {
      this.logger.error('Free-license grant persistence failed', error as Error);
      throw new ServiceUnavailableException('Free-license persistence is not available');
    }
  }

  async revoke(command: RevokeFreeLicenseCommand): Promise<{
    grant: FreeLicenseGrantSnapshot;
    auditId: string;
  }> {
    if (!this.isFeatureActive()) {
      throw new ServiceUnavailableException({
        code: FREE_LICENSE_DENY_CODE.FEATURE_DISABLED,
        message: 'OPD-02 free-license governance is disabled',
      });
    }

    await this.expiry.expireDueGrants({ organizationId: command.organizationId });

    const reason = command.reason?.trim() ?? '';
    if (reason.length < 8) {
      throw new BadRequestException('Revocation reason is required');
    }

    const result = await this.persistence.revokeGrantWithAudit({
      grantId: command.grantId,
      organizationId: command.organizationId,
      actorUserId: command.actorUserId,
      reason,
    });

    if (!result) {
      throw new ForbiddenException({
        code: FREE_LICENSE_DENY_CODE.GRANT_NOT_FOUND,
        message: 'Free-license grant not found for organization',
      });
    }

    return {
      grant: mapGrantRowToSnapshot(result.grant),
      auditId: result.audit.id,
    };
  }
}