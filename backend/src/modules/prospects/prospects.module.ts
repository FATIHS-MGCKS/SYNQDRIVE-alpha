import { Module } from '@nestjs/common';
import { AiModule } from '@modules/ai/ai.module';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
import prsAiBudgetConfig from '@config/prs-ai-budget.config';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { RedisModule } from '@shared/redis/redis.module';
import { QUEUE_NAMES } from '@workers/queues/queue-names';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ProspectsEntityResolutionService } from './prospects-entity-resolution.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { ProspectGeocodeCacheService } from './geocode/prospect-geocode-cache.service';
import { ProspectGeocodeService } from './geocode/prospect-geocode.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import {
  ImportProspectsValidationPipe,
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
} from './dto';
import { PrsAiBudgetService } from './prs-ai-budget/prs-ai-budget.service';
import { ProspectAiResearchJobService } from './ai-research/prospect-ai-research-job.service';
import { ProspectAiResearchJobProducerService } from './ai-research/prospect-ai-research-job.producer.service';
import { ProspectAiResearchExecutionService } from './ai-research/prospect-ai-research-execution.service';
import { ProspectAiResearchReviewService } from './ai-research/prospect-ai-research-review.service';
import { ProspectAiResearchApplyPreviewService } from './ai-research/prospect-ai-research-apply-preview.service';
import { ProspectAiResearchApplyConfirmService } from './ai-research/prospect-ai-research-apply-confirm.service';
import { ProspectAiResearchBatchAdmissionService } from './ai-research/prospect-ai-research-batch-admission.service';
import { ProspectAiResearchOutreachDraftAdmissionService } from './ai-research/prospect-ai-research-outreach-draft-admission.service';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { ProspectLifecycleService } from './lifecycle/prospect-lifecycle.service';
import { ProspectCrmActivitiesTasksService } from './activities-tasks/prospect-crm-activities-tasks.service';
import { OrganizationsModule } from '@modules/organizations/organizations.module';
import { ProspectConversionSagaService } from './conversion/prospect-conversion-saga.service';
import { ProspectConversionOrganizationsAdapter } from './conversion/prospect-conversion-organizations.adapter';
import { PROSPECT_CONVERSION_ORGANIZATIONS_PORT } from './conversion/prospect-conversion-organizations.port';

@Module({
  imports: [
    AiModule,
    OrganizationsModule,
    ConfigModule.forFeature(prospectGeocodeConfig),
    ConfigModule.forFeature(prsAiBudgetConfig),
    ConfigModule.forFeature(prsAiResearchConfig),
    RedisModule,
    BullModule.registerQueue(
      { name: QUEUE_NAMES.PROSPECTS_GEOCODE },
      { name: QUEUE_NAMES.PROSPECTS_AI_RESEARCH },
    ),
  ],
  controllers: [ProspectsController],
  providers: [
    ProspectsService,
    ProspectsResearchCsvTemplateService,
    ProspectsResearchCsvParseService,
    ProspectsResearchCsvImportPreviewService,
    ProspectsResearchCsvImportConfirmService,
    ProspectsResearchCsvImportBatchService,
    ProspectsResearchCsvExportService,
    ProspectsEntityResolutionService,
    ProspectGeocodeCacheService,
    ProspectGeocodeService,
    ProspectGeocodeJobProducerService,
    PrsAiBudgetService,
    ProspectAiResearchJobService,
    ProspectAiResearchJobProducerService,
    ProspectAiResearchExecutionService,
    ProspectAiResearchReviewService,
    ProspectAiResearchApplyPreviewService,
    ProspectAiResearchApplyConfirmService,
    ProspectAiResearchBatchAdmissionService,
    ProspectAiResearchOutreachDraftAdmissionService,
    ProspectLeadScoreService,
    ProspectLifecycleService,
    ProspectCrmActivitiesTasksService,
    ProspectConversionSagaService,
    ProspectConversionOrganizationsAdapter,
    {
      provide: PROSPECT_CONVERSION_ORGANIZATIONS_PORT,
      useExisting: ProspectConversionOrganizationsAdapter,
    },
    ImportProspectsValidationPipe,
    ProspectImportCrmGuardPipe,
    ProspectUpdateCrmGuardPipe,
  ],
  exports: [
    ProspectsService,
    ProspectsResearchCsvParseService,
    ProspectsEntityResolutionService,
    ProspectGeocodeService,
    ProspectGeocodeJobProducerService,
    PrsAiBudgetService,
    ProspectAiResearchJobService,
    ProspectAiResearchJobProducerService,
    ProspectAiResearchExecutionService,
    ProspectLeadScoreService,
    ProspectLifecycleService,
    ProspectCrmActivitiesTasksService,
  ],
})
export class ProspectsModule {}