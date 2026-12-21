import { BadRequestException, Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Roles } from '@shared/decorators/roles.decorator';
import { RolesGuard } from '@shared/auth/roles.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { PdiMasterIntelligenceReadService } from './pdi-master-intelligence-read.service';

/**
 * Read-only Master Admin PDI device intelligence (PR4). Sensitive reads require IAM step-up
 * (`MASTER_AUDIT_EXPORT` per PDI-DEC-SEC-GAP-002 / PDI-T-402) when Master Admin MFA flags are enforced.
 */
@Controller('admin/master-intelligence/pdi')
@UseGuards(RolesGuard, MasterAdminMfaGuard)
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_AUDIT_EXPORT)
@Roles('MASTER_ADMIN')
export class PdiMasterIntelligenceReadController {
  constructor(private readonly reads: PdiMasterIntelligenceReadService) {}

  @Get('devices/:physicalDeviceId/intelligence')
  getIntelligence(
    @Param('physicalDeviceId') physicalDeviceId: string,
    @Query('organizationId') organizationId?: string,
  ) {
    return this.reads.getDeviceIntelligence(physicalDeviceId, organizationId ?? null);
  }

  @Get('devices/:physicalDeviceId/connection-episodes')
  getConnectionEpisodes(
    @Param('physicalDeviceId') physicalDeviceId: string,
    @Query('organizationId') organizationId: string,
    @Query('vehicleId') vehicleId: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    if (!organizationId?.trim() || !vehicleId?.trim()) {
      throw new BadRequestException('organizationId and vehicleId are required');
    }
    return this.reads.getConnectionEpisodes({
      physicalDeviceId,
      organizationId: organizationId.trim(),
      vehicleId: vehicleId.trim(),
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      cursor: cursor ?? null,
    });
  }
}
