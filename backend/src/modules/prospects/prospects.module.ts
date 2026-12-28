import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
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

@Module({
  imports: [
    ConfigModule.forFeature(prospectGeocodeConfig),
    BullModule.registerQueue({ name: QUEUE_NAMES.PROSPECTS_GEOCODE }),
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
  ],
})
export class ProspectsModule {}