import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ProspectsService } from './prospects.service';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { RequireMasterProspectsPermission } from '@shared/decorators/require-master-prospects-permission.decorator';
import { MASTER_PROSPECTS_WIRED_PLATFORM_KEYS } from '@modules/users/platform-permissions/master-prospects-platform-permission.catalog';
import { PROSPECTS_MASTER_ADMIN_MFA } from './prospects-master-admin-mfa.catalog';
import {
  catalogMutationFieldNames,
  MasterCatalogAdminAuditService,
  type CatalogAdminAuditRequest,
} from '@modules/activity-log/master-catalog-admin-audit.service';
import {
  CreateProspectDto,
  ImportProspectRowDto,
  ListProspectsQueryDto,
  PROSPECTS_VALIDATION_PIPE_OPTIONS,
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
  UpdateProspectDto,
} from './dto';
import { ImportProspectsValidationPipe } from './dto/import-prospects-validation.pipe';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { PaginationParams } from '@shared/utils/pagination';

type AuthedRequest = CatalogAdminAuditRequest;

const P = MASTER_PROSPECTS_WIRED_PLATFORM_KEYS;

@Controller('admin/prospects')
@UseGuards(MasterProspectsPermissionGuard, MasterAdminMfaGuard)
export class ProspectsController {
  constructor(
    private readonly prospectsService: ProspectsService,
    private readonly catalogAudit: MasterCatalogAdminAuditService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  @Get()
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async findAll(@Query() query: ListProspectsQueryDto) {
    return this.prospectsService.listAdmin(query);
  }

  @Post('import')
  @RequireMasterProspectsPermission(P.IMPORT)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(ImportProspectsValidationPipe, ProspectImportCrmGuardPipe)
  async import(@Body() body: ImportProspectRowDto[], @Req() req: AuthedRequest) {
    const result = await this.prospectsService.importRows(body);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'IMPORT',
      resource: 'prospect_batch',
      entityId: 'prospect_import',
      extraMetadata: { importCount: result.count },
    });
    return result;
  }

  @Get(':id')
  @RequireMasterProspectsPermission(P.READ)
  async findOne(@Param('id') id: string) {
    const detail = await this.prospectsService.findDetailById(id);
    if (!detail) throw new NotFoundException('Prospect not found');
    return detail;
  }

  @Post()
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async create(@Body() body: CreateProspectDto, @Req() req: AuthedRequest) {
    const created = await this.prospectsService.createFromDto(body, req.user?.id);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect',
      entityId: created.id,
    });
    return created;
  }

  @Patch(':id')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(
    new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS),
    ProspectUpdateCrmGuardPipe,
  )
  async update(
    @Param('id') id: string,
    @Body() body: UpdateProspectDto,
    @Req() req: AuthedRequest,
  ) {
    const updated = await this.prospectsService.updateFromDto(id, body, req.user?.id);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect',
      entityId: updated.id,
      updatedFieldNames: catalogMutationFieldNames(body),
    });
    return updated;
  }

  @Delete(':id')
  @RequireMasterProspectsPermission(P.RETENTION_ADMIN)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async delete(@Param('id') id: string, @Req() req: AuthedRequest) {
    const deleted = await this.prospectsService.deleteAdmin(id, req.user?.id);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'DELETE',
      resource: 'prospect',
      entityId: deleted.id,
    });
    return deleted;
  }

  @Post(':id/convert')
  @RequireMasterProspectsPermission(P.CONVERT)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async convertToOrganization(@Param('id') id: string, @Req() req: AuthedRequest) {
    const result = await this.prospectsService.convertToOrganization(id);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CONVERT',
      resource: 'prospect',
      entityId: id,
      targetOrganizationId: result.organizationId,
      extraMetadata: { convertedOrganizationId: result.organizationId },
    });
    return result;
  }

  @Get(':id/activity')
  @RequireMasterProspectsPermission(P.READ)
  async getActivityLog(
    @Param('id') id: string,
    @Query() query: PaginationParams,
  ) {
    const prospect = await this.prospectsService.findById(id);
    if (!prospect) throw new NotFoundException('Prospect not found');
    return this.activityLogService.findMasterCatalogEntityAuditTimeline({
      ...query,
      entityId: id,
      catalogAuditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
    });
  }

  @Get(':id/contacts')
  @RequireMasterProspectsPermission(P.READ)
  async getContacts(@Param('id') id: string) {
    const prospect = await this.prospectsService.findById(id);
    if (!prospect) return null;
    return {
      contactName: prospect.contactName,
      email: prospect.email,
      phone: prospect.phone,
    };
  }
}