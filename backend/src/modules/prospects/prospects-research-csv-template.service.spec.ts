import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import {
  PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT,
  PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME,
  PRS_RESEARCH_CSV_TEMPLATE_HEADERS_FIXTURE_RELATIVE,
} from './prospects-research-csv-template.constants';

const REPO_ROOT = join(__dirname, '../../../..');

describe('ProspectsResearchCsvTemplateService', () => {
  const service = new ProspectsResearchCsvTemplateService();

  it('returns authoritative fixture header row (46 columns)', () => {
    const expected = readFileSync(
      join(REPO_ROOT, PRS_RESEARCH_CSV_TEMPLATE_HEADERS_FIXTURE_RELATIVE),
      'utf8',
    )
      .replace(/^\uFEFF/, '')
      .trimEnd();
    expect(service.getHeaderLine()).toBe(expected);
    expect(service.getHeaderLine().split(',')).toHaveLength(PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT);
  });

  it('exposes UTF-8 bytes with trailing newline for CSV consumers', () => {
    const bytes = service.getHeaderRowUtf8Bytes();
    expect(bytes.toString('utf8').endsWith('\n')).toBe(true);
    expect(bytes.toString('utf8').trimEnd()).toBe(service.getHeaderLine());
  });

  it('documents contract filename constant', () => {
    expect(PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME).toBe(
      'synqdrive_prospects_research_template_v1.1.csv',
    );
  });
});