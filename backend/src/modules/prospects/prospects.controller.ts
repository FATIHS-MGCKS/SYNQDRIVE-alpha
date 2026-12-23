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
import { Roles } from '@shared/decorators/roles.decorator';
import { RolesGuard } from '@shared/auth/roles.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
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

type AuthedRequest = CatalogAdminAuditRequest;

@Controller('admin/prospects')
@UseGuards(RolesGuard, MasterAdminMfaGuard)
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS)
@Roles('MASTER_ADMIN')
export class ProspectsController {
  constructor(
    private readonly prospectsService: ProspectsService,
    private readonly catalogAudit: MasterCatalogAdminAuditService,
  ) {}

  @Get()
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async findAll(@Query() query: ListProspectsQueryDto) {
    return this.prospectsService.listAdmin(query);
  }

  @Post('import')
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
  async findOne(@Param('id') id: string) {
    const detail = await this.prospectsService.findDetailById(id);
    if (!detail) throw new NotFoundException('Prospect not found');
    return detail;
  }

  @Post()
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
  async delete(@Param('id') id: string, @Req() req: AuthedRequest) {
    const deleted = await this.prospectsService.deleteAdmin(id);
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
  async getActivityLog(@Param('id') id: string) {
    const prospect = await this.prospectsService.findById(id);
    if (!prospect) return null;
    return { lastContactedAt: prospect.lastContactedAt, notes: prospect.notes };
  }

  @Get(':id/contacts')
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