import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';

/** Minimal stub for ProspectsController HTTP security test modules. */
export const prospectsResearchCsvTemplateServiceStub: Pick<
  ProspectsResearchCsvTemplateService,
  'getHeaderLine' | 'getHeaderRowUtf8Bytes'
> = {
  getHeaderLine: () => 'external_research_namespace',
  getHeaderRowUtf8Bytes: () => Buffer.from('external_research_namespace\n', 'utf8'),
};

export const prospectsResearchCsvTemplateServiceProvider = {
  provide: ProspectsResearchCsvTemplateService,
  useValue: prospectsResearchCsvTemplateServiceStub,
};