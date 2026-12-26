import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE } from './prospects-research-csv-template.constants';

const REPO_ROOT = join(__dirname, '../../../..');

function fixtureExample(name: string): string {
  return readFileSync(
    join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, name),
    'utf8',
  );
}

describe('ProspectsResearchCsvImportPreviewService', () => {
  const service = new ProspectsResearchCsvImportPreviewService(
    new ProspectsResearchCsvParseService(new ProspectsResearchCsvTemplateService()),
  );

  it('returns previewId and revisionToken for valid fixture', () => {
    const result = service.previewUtf8(fixtureExample('research-row-valid.v1.csv'));
    expect(result.previewId).toBeDefined();
    expect(result.revisionToken).toHaveLength(64);
    expect(result.summary.validRows).toBe(1);
    expect(service.getStoredPreview(result.previewId)?.revisionToken).toBe(result.revisionToken);
  });

  it('rejects CRM-protected columns in header with CRM_FIELD_PROTECTED', () => {
    const parse = new ProspectsResearchCsvParseService(new ProspectsResearchCsvTemplateService());
    const headerLine = [...parse.getCanonicalHeaderNames()];
    headerLine[0] = 'status';
    const cells = headerLine.map((col) => (col === 'company_name' ? 'Acme' : col === 'business_type' ? 'RENTAL' : ''));
    const csv = `${headerLine.join(',')}\n${cells.join(',')}`;
    const result = service.previewUtf8(csv);
    expect(
      result.header.errors.some((e) => e.code === 'CRM_FIELD_PROTECTED' && e.column === 'status'),
    ).toBe(true);
  });

  it('surfaces invalid row schema from fixture', () => {
    const result = service.previewUtf8(fixtureExample('research-row-invalid.v1.csv'));
    expect(result.summary.validRows).toBe(0);
    expect(result.rows[0]?.errors.some((e) => e.code === 'PRS_CSV_ROW_SCHEMA')).toBe(true);
  });
});