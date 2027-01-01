import {
  BadRequestException,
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
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
  Header,
  StreamableFile,
  Headers,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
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
  CreateProspectContactDto,
  CreateProspectDto,
  CreateProspectLocationDto,
  ImportProspectRowDto,
  ListProspectsQueryDto,
  PROSPECTS_VALIDATION_PIPE_OPTIONS,
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
  UpdateProspectContactDto,
  UpdateProspectDto,
  UpdateProspectLocationDto,
  CreateProspectResearchSnapshotDto,
  ProspectResearchRowPayloadGuardPipe,
} from './dto';
import { ImportProspectsValidationPipe } from './dto/import-prospects-validation.pipe';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { PaginationParams } from '@shared/utils/pagination';
import { PRS_RESEARCH_CSV_CONTRACT_VERSION } from './prospect-legacy-row-mapper';
import { PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME } from './prospects-research-csv-template.constants';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ListImportBatchesQueryDto } from './dto/list-import-batches-query.dto';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { PRS_RESEARCH_CSV_EXPORT_DOWNLOAD_FILENAME } from './prospects-research-csv-export.constants';
import { PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES } from './prospects-research-csv-import-preview.constants';
import { ConfirmResearchCsvImportDto } from './dto/confirm-research-csv-import.dto';
import { ConfirmProspectAiResearchApplyDto } from './dto/confirm-prospect-ai-research-apply.dto';
import { PreviewProspectAiResearchApplyDto } from './dto/preview-prospect-ai-research-apply.dto';
import { ProspectAiResearchReviewService } from './ai-research/prospect-ai-research-review.service';
import { ProspectAiResearchApplyPreviewService } from './ai-research/prospect-ai-research-apply-preview.service';
import { ProspectAiResearchApplyConfirmService } from './ai-research/prospect-ai-research-apply-confirm.service';
import { ProspectAiResearchBatchAdmissionService } from './ai-research/prospect-ai-research-batch-admission.service';
import { ProspectAiResearchOutreachDraftAdmissionService } from './ai-research/prospect-ai-research-outreach-draft-admission.service';
import { BatchProspectAiResearchDto } from './dto/batch-prospect-ai-research.dto';
import { StartProspectAiOutreachDraftDto } from './dto/start-prospect-ai-outreach-draft.dto';
import { mapPersistedProspectLeadScore, ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { ProspectLifecycleService } from './lifecycle/prospect-lifecycle.service';
import { ProspectLifecycleTransitionDto } from './dto/lifecycle-transition.dto';
import { ListLifecycleTransitionsQueryDto } from './dto/list-lifecycle-transitions-query.dto';
import { ProspectCrmActivitiesTasksService } from './activities-tasks/prospect-crm-activities-tasks.service';
import {
  CreateProspectActivityDto,
  CreateProspectTaskDto,
  ListProspectActivitiesQueryDto,
  ListProspectTasksQueryDto,
  UpdateProspectTaskDto,
} from './dto';
import { UserPlatformRole } from '@prisma/client';

type AuthedRequest = CatalogAdminAuditRequest;

function crmActivitiesTasksActor(req: AuthedRequest) {
  return {
    userId: req.user?.id,
    platformRole: req.user?.platformRole as UserPlatformRole | undefined,
    platformPermissions: req.user?.platformPermissions,
  };
}

const P = MASTER_PROSPECTS_WIRED_PLATFORM_KEYS;

@Controller('admin/prospects')
@UseGuards(MasterProspectsPermissionGuard, MasterAdminMfaGuard)
export class ProspectsController {
  constructor(
    private readonly prospectsService: ProspectsService,
    private readonly catalogAudit: MasterCatalogAdminAuditService,
    private readonly activityLogService: ActivityLogService,
    private readonly researchCsvTemplate: ProspectsResearchCsvTemplateService,
    private readonly researchCsvImportPreview: ProspectsResearchCsvImportPreviewService,
    private readonly researchCsvImportConfirm: ProspectsResearchCsvImportConfirmService,
    private readonly researchCsvImportBatches: ProspectsResearchCsvImportBatchService,
    private readonly researchCsvExport: ProspectsResearchCsvExportService,
    private readonly aiResearchReview: ProspectAiResearchReviewService,
    private readonly aiResearchApplyPreview: ProspectAiResearchApplyPreviewService,
    private readonly aiResearchApplyConfirm: ProspectAiResearchApplyConfirmService,
    private readonly aiResearchBatchAdmission: ProspectAiResearchBatchAdmissionService,
    private readonly aiResearchOutreachDraftAdmission: ProspectAiResearchOutreachDraftAdmissionService,
    private readonly prospectLeadScores: ProspectLeadScoreService,
    private readonly prospectLifecycle: ProspectLifecycleService,
    private readonly prospectCrmActivitiesTasks: ProspectCrmActivitiesTasksService,
  ) {}

  @Get('ai/jobs')
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  listAiResearchReviewJobs(@Query('prospectId') prospectId?: string) {
    return this.aiResearchReview.listReviewRequired({
      prospectId: prospectId?.trim() || undefined,
    });
  }

  @Get('ai/jobs/:jobId')
  @RequireMasterProspectsPermission(P.READ)
  getAiResearchJob(@Param('jobId') jobId: string) {
    return this.aiResearchReview.getJob(jobId);
  }

  @Post('ai/jobs/:jobId/apply/preview')
  @RequireMasterProspectsPermission(P.WRITE)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async previewAiResearchApply(
    @Param('jobId') jobId: string,
    @Body() body: PreviewProspectAiResearchApplyDto,
  ) {
    return this.aiResearchApplyPreview.previewApply(jobId, body.fieldKeys);
  }

  @Post('ai/jobs/:jobId/apply/confirm')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async confirmAiResearchApply(
    @Param('jobId') jobId: string,
    @Body() body: ConfirmProspectAiResearchApplyDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthedRequest,
  ) {
    if (jobId !== body.jobId) {
      throw new BadRequestException({
        code: 'AI_RESEARCH_JOB_MISMATCH',
        message: 'Job id in URL does not match confirm body',
      });
    }
    const result = await this.aiResearchApplyConfirm.confirm(
      body,
      idempotencyKey ?? '',
      req.user?.id,
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_ai_research_apply',
      entityId: result.prospectId,
      extraMetadata: {
        jobId: result.jobId,
        appliedFieldKeys: result.appliedFieldKeys,
        idempotencyKey: result.idempotencyKey,
      },
    });
    return result;
  }

  @Post('ai/jobs/:jobId/reject')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async rejectAiResearchJob(@Param('jobId') jobId: string, @Req() req: AuthedRequest) {
    const result = await this.aiResearchReview.rejectJob(jobId, req.user?.id);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_ai_research_reject',
      entityId: result.prospectId,
      extraMetadata: { jobId: result.jobId },
    });
    return result;
  }

  @Post('ai/research/batch')
  @RequireMasterProspectsPermission(P.WRITE)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async batchAdmitAiResearch(
    @Body() body: BatchProspectAiResearchDto,
    @Req() req: AuthedRequest,
  ) {
    const result = await this.aiResearchBatchAdmission.admitBatch({
      prospectIds: body.prospectIds,
      requestedByUserId: req.user?.id,
    });
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_ai_research_batch',
      entityId: result.batchId,
      extraMetadata: {
        flow: result.flow,
        requestedCount: result.requestedCount,
        enqueuedCount: result.enqueuedCount,
        errorCount: result.errorCount,
      },
    });
    return result;
  }

  @Post(':id/ai/research')
  @RequireMasterProspectsPermission(P.WRITE)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async startProspectAiOutreachDraft(
    @Param('id') prospectId: string,
    @Body() body: StartProspectAiOutreachDraftDto,
    @Req() req: AuthedRequest,
  ) {
    const result = await this.aiResearchOutreachDraftAdmission.admitOutreachDraft({
      prospectId: prospectId.trim(),
      flow: body.flow,
      channel: body.channel,
      templateKey: body.templateKey,
      requestedByUserId: req.user?.id,
    });
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_ai_research_outreach_draft',
      entityId: result.durableJobId || prospectId,
      extraMetadata: {
        flow: result.flow,
        channel: result.channel,
        templateKey: result.templateKey,
        enqueued: result.enqueued,
        admissionId: result.admissionId,
      },
    });
    return result;
  }

  @Get()
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async findAll(@Query() query: ListProspectsQueryDto) {
    return this.prospectsService.listAdmin(query);
  }

  @Post('import/preview')
  @RequireMasterProspectsPermission(P.IMPORT)
  @Header('X-SynqDrive-Contract-Version', PRS_RESEARCH_CSV_CONTRACT_VERSION)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES },
    }),
  )
  previewResearchCsvImport(@UploadedFile() file: Express.Multer.File | undefined) {
    const csvUtf8 = resolveResearchCsvUploadUtf8(file);
    return this.researchCsvImportPreview.previewUtf8(csvUtf8);
  }

  @Get('import/batches')
  @RequireMasterProspectsPermission(P.IMPORT)
  @Header('X-SynqDrive-Contract-Version', PRS_RESEARCH_CSV_CONTRACT_VERSION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  listResearchCsvImportBatches(@Query() query: ListImportBatchesQueryDto) {
    return this.researchCsvImportBatches.listBatches(query);
  }

  @Post('import/confirm')
  @RequireMasterProspectsPermission(P.IMPORT)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @Header('X-SynqDrive-Contract-Version', PRS_RESEARCH_CSV_CONTRACT_VERSION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async confirmResearchCsvImport(
    @Body() body: ConfirmResearchCsvImportDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: AuthedRequest,
  ) {
    const result = await this.researchCsvImportConfirm.confirm(
      body,
      idempotencyKey ?? '',
      req.user?.id,
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'IMPORT',
      resource: 'prospect_import_confirm',
      entityId: result.batchId,
      extraMetadata: {
        previewId: result.previewId,
        admitted: result.summary.admitted,
        errors: result.summary.errors,
        idempotencyKey: result.idempotencyKey,
      },
    });
    return result;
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

  @Get('export/research')
  @RequireMasterProspectsPermission(P.EXPORT_RESEARCH)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('X-SynqDrive-Contract-Version', PRS_RESEARCH_CSV_CONTRACT_VERSION)
  @Header(
    'Content-Disposition',
    `attachment; filename="${PRS_RESEARCH_CSV_EXPORT_DOWNLOAD_FILENAME}"`,
  )
  async downloadResearchCsvExport(): Promise<StreamableFile> {
    const bytes = await this.researchCsvExport.getResearchExportUtf8Bytes();
    return new StreamableFile(bytes);
  }

  @Get('csv/template')
  @RequireMasterProspectsPermission(P.IMPORT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('X-SynqDrive-Contract-Version', PRS_RESEARCH_CSV_CONTRACT_VERSION)
  @Header(
    'Content-Disposition',
    `attachment; filename="${PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME}"`,
  )
  downloadResearchCsvTemplate(): StreamableFile {
    return new StreamableFile(this.researchCsvTemplate.getHeaderRowUtf8Bytes());
  }

  @Get(':id/lifecycle/transitions')
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  listLifecycleTransitions(
    @Param('id') id: string,
    @Query() query: ListLifecycleTransitionsQueryDto,
  ) {
    return this.prospectLifecycle.listTransitionsAdmin(id, query);
  }

  @Post(':id/lifecycle/transition')
  @RequireMasterProspectsPermission(P.LIFECYCLE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async transitionLifecycle(
    @Param('id') id: string,
    @Body() body: ProspectLifecycleTransitionDto,
    @Req() req: AuthedRequest,
  ) {
    const updated = await this.prospectLifecycle.transitionAdmin(id, {
      toStatus: body.toStatus,
      reasonCode: body.reasonCode,
      nonLinearOverride: body.nonLinearOverride,
      actorUserId: req.user?.id,
      actorPlatformPermissions: req.user?.platformPermissions,
    });
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_lifecycle',
      entityId: id,
      extraMetadata: {
        toStatus: body.toStatus,
        reasonCode: body.reasonCode ?? null,
        nonLinearOverride: body.nonLinearOverride === true,
      },
    });
    return updated;
  }

  @Get(':id/activities')
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  listActivities(
    @Param('id') prospectId: string,
    @Query() query: ListProspectActivitiesQueryDto,
  ) {
    return this.prospectCrmActivitiesTasks.listActivitiesAdmin(prospectId, query);
  }

  @Post(':id/activities')
  @RequireMasterProspectsPermission(P.ACTIVITY_WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async createActivity(
    @Param('id') prospectId: string,
    @Body() body: CreateProspectActivityDto,
    @Req() req: AuthedRequest,
  ) {
    const created = await this.prospectCrmActivitiesTasks.createActivityAdmin(prospectId, body, {
      userId: req.user?.id,
      platformPermissions: req.user?.platformPermissions,
    });
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_activity',
      entityId: prospectId,
      extraMetadata: {
        prospectId,
        subResourceId: created.id,
        activityType: created.activityType,
      },
    });
    return created;
  }

  @Get(':id/tasks')
  @RequireMasterProspectsPermission(P.READ)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  listTasks(@Param('id') prospectId: string, @Query() query: ListProspectTasksQueryDto) {
    return this.prospectCrmActivitiesTasks.listTasksAdmin(prospectId, query);
  }

  @Post(':id/tasks')
  @RequireMasterProspectsPermission(P.TASK_WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async createTask(
    @Param('id') prospectId: string,
    @Body() body: CreateProspectTaskDto,
    @Req() req: AuthedRequest,
  ) {
    const created = await this.prospectCrmActivitiesTasks.createTaskAdmin(
      prospectId,
      body,
      crmActivitiesTasksActor(req),
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_task',
      entityId: prospectId,
      extraMetadata: { prospectId, subResourceId: created.id },
    });
    return created;
  }

  @Patch(':id/tasks/:taskId')
  @RequireMasterProspectsPermission(P.TASK_WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async updateTask(
    @Param('id') prospectId: string,
    @Param('taskId') taskId: string,
    @Body() body: UpdateProspectTaskDto,
    @Req() req: AuthedRequest,
  ) {
    const updated = await this.prospectCrmActivitiesTasks.updateTaskAdmin(
      prospectId,
      taskId,
      body,
      crmActivitiesTasksActor(req),
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_task',
      entityId: prospectId,
      updatedFieldNames: catalogMutationFieldNames(body),
      extraMetadata: { prospectId, subResourceId: taskId },
    });
    return updated;
  }

  @Post(':id/lead-score/recalculate')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async recalculateLeadScore(@Param('id') id: string, @Req() req: AuthedRequest) {
    const result = await this.prospectLeadScores.recalculateAndPersist(
      id,
      'manual_recalculate',
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_lead_score',
      entityId: result.id,
      extraMetadata: {
        prospectId: id,
        leadScore: result.leadScore,
        version: result.version,
      },
    });
    return mapPersistedProspectLeadScore({
      id: result.id,
      prospectId: id,
      version: result.version,
      leadScore: result.leadScore,
      researchConfidenceScore: result.researchConfidenceScore,
      economic: result.economic,
      digital: result.digital,
      completeness: result.completeness,
      marketPlausibility: result.marketPlausibility,
      engagement: result.engagement,
      explainability: result.explainability as object,
      triggerSource: 'manual_recalculate',
      calculatedAt: result.calculatedAt,
    });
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
  async listContacts(@Param('id') prospectId: string) {
    return this.prospectsService.listContactsAdmin(prospectId);
  }

  @Post(':id/contacts')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async createContact(
    @Param('id') prospectId: string,
    @Body() body: CreateProspectContactDto,
    @Req() req: AuthedRequest,
  ) {
    const created = await this.prospectsService.createContactAdmin(prospectId, body);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_contact',
      entityId: prospectId,
      extraMetadata: { prospectId, subResourceId: created.id },
    });
    return created;
  }

  @Patch(':id/contacts/:contactId')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async updateContact(
    @Param('id') prospectId: string,
    @Param('contactId') contactId: string,
    @Body() body: UpdateProspectContactDto,
    @Req() req: AuthedRequest,
  ) {
    const updated = await this.prospectsService.updateContactAdmin(
      prospectId,
      contactId,
      body,
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_contact',
      entityId: prospectId,
      updatedFieldNames: catalogMutationFieldNames(body),
      extraMetadata: { prospectId, subResourceId: contactId },
    });
    return updated;
  }

  @Delete(':id/contacts/:contactId')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async deleteContact(
    @Param('id') prospectId: string,
    @Param('contactId') contactId: string,
    @Req() req: AuthedRequest,
  ) {
    const deleted = await this.prospectsService.deleteContactAdmin(prospectId, contactId);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'DELETE',
      resource: 'prospect_contact',
      entityId: prospectId,
      extraMetadata: { prospectId, subResourceId: contactId },
    });
    return deleted;
  }

  @Get(':id/locations')
  @RequireMasterProspectsPermission(P.READ)
  async listLocations(@Param('id') prospectId: string) {
    return this.prospectsService.listLocationsAdmin(prospectId);
  }

  @Post(':id/locations')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async createLocation(
    @Param('id') prospectId: string,
    @Body() body: CreateProspectLocationDto,
    @Req() req: AuthedRequest,
  ) {
    const created = await this.prospectsService.createLocationAdmin(prospectId, body);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_location',
      entityId: prospectId,
      extraMetadata: { prospectId, subResourceId: created.id },
    });
    return created;
  }

  @Patch(':id/locations/:locationId')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS))
  async updateLocation(
    @Param('id') prospectId: string,
    @Param('locationId') locationId: string,
    @Body() body: UpdateProspectLocationDto,
    @Req() req: AuthedRequest,
  ) {
    const updated = await this.prospectsService.updateLocationAdmin(
      prospectId,
      locationId,
      body,
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_location',
      entityId: prospectId,
      updatedFieldNames: catalogMutationFieldNames(body),
      extraMetadata: { prospectId, subResourceId: locationId },
    });
    return updated;
  }

  @Delete(':id/locations/:locationId')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async deleteLocation(
    @Param('id') prospectId: string,
    @Param('locationId') locationId: string,
    @Req() req: AuthedRequest,
  ) {
    const deleted = await this.prospectsService.deleteLocationAdmin(prospectId, locationId);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'DELETE',
      resource: 'prospect_location',
      entityId: prospectId,
      extraMetadata: { prospectId, subResourceId: locationId },
    });
    return deleted;
  }

  @Get(':id/research-snapshots')
  @RequireMasterProspectsPermission(P.READ)
  async listResearchSnapshots(@Param('id') prospectId: string) {
    return this.prospectsService.listResearchSnapshotsAdmin(prospectId);
  }

  @Get(':id/research-snapshots/:snapshotId')
  @RequireMasterProspectsPermission(P.READ)
  async getResearchSnapshot(
    @Param('id') prospectId: string,
    @Param('snapshotId') snapshotId: string,
  ) {
    return this.prospectsService.findResearchSnapshotAdmin(prospectId, snapshotId);
  }

  @Post(':id/research-snapshots')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  @UsePipes(
    new ValidationPipe(PROSPECTS_VALIDATION_PIPE_OPTIONS),
    ProspectResearchRowPayloadGuardPipe,
  )
  async createResearchSnapshot(
    @Param('id') prospectId: string,
    @Body() body: CreateProspectResearchSnapshotDto,
    @Req() req: AuthedRequest,
  ) {
    const created = await this.prospectsService.createResearchSnapshotAdmin(
      prospectId,
      body,
      req.user?.id,
    );
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'CREATE',
      resource: 'prospect_research_snapshot',
      entityId: prospectId,
      extraMetadata: {
        prospectId,
        subResourceId: created.id,
        sequenceNumber: created.sequenceNumber,
        admissionSource: created.admissionSource,
      },
    });
    return created;
  }

  @Post(':id/research-snapshots/:snapshotId/admit')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async admitResearchSnapshot(
    @Param('id') prospectId: string,
    @Param('snapshotId') snapshotId: string,
    @Req() req: AuthedRequest,
  ) {
    const admitted = await this.prospectsService.admitResearchSnapshotAdmin(prospectId, snapshotId);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_research_snapshot',
      entityId: prospectId,
      extraMetadata: {
        prospectId,
        subResourceId: snapshotId,
        snapshotAction: 'ADMIT',
        sequenceNumber: admitted.sequenceNumber,
      },
    });
    return admitted;
  }

  @Post(':id/research-snapshots/:snapshotId/reject')
  @RequireMasterProspectsPermission(P.WRITE)
  @RequireMasterAdminMfa(PROSPECTS_MASTER_ADMIN_MFA.CATALOG_MUTATION)
  async rejectResearchSnapshot(
    @Param('id') prospectId: string,
    @Param('snapshotId') snapshotId: string,
    @Req() req: AuthedRequest,
  ) {
    const rejected = await this.prospectsService.rejectResearchSnapshotAdmin(prospectId, snapshotId);
    this.catalogAudit.recordMutation({
      req,
      domain: 'PROSPECT',
      operation: 'UPDATE',
      resource: 'prospect_research_snapshot',
      entityId: prospectId,
      extraMetadata: {
        prospectId,
        subResourceId: snapshotId,
        snapshotAction: 'REJECT',
        sequenceNumber: rejected.sequenceNumber,
      },
    });
    return rejected;
  }
}

function resolveResearchCsvUploadUtf8(file: Express.Multer.File | undefined): string {
  if (file?.buffer) {
    return file.buffer.toString('utf8');
  }
  throw new BadRequestException('Research CSV required: multipart field "file"');
}