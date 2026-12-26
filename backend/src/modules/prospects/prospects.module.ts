import { Module } from '@nestjs/common';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsEntityResolutionService } from './prospects-entity-resolution.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import {
  ImportProspectsValidationPipe,
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
} from './dto';

@Module({
  controllers: [ProspectsController],
  providers: [
    ProspectsService,
    ProspectsResearchCsvTemplateService,
    ProspectsResearchCsvParseService,
    ProspectsResearchCsvImportPreviewService,
    ProspectsResearchCsvImportConfirmService,
    ProspectsResearchCsvExportService,
    ProspectsEntityResolutionService,
    ImportProspectsValidationPipe,
    ProspectImportCrmGuardPipe,
    ProspectUpdateCrmGuardPipe,
  ],
  exports: [
    ProspectsService,
    ProspectsResearchCsvParseService,
    ProspectsEntityResolutionService,
  ],
})
export class ProspectsModule {}
