import { Module } from '@nestjs/common';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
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
    ImportProspectsValidationPipe,
    ProspectImportCrmGuardPipe,
    ProspectUpdateCrmGuardPipe,
  ],
  exports: [ProspectsService],
})
export class ProspectsModule {}
