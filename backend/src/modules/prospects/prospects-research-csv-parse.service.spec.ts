import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import {
  PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE,
  PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT,
} from './prospects-research-csv-template.constants';

const REPO_ROOT = join(__dirname, '../../../..');

function fixtureExample(name: string): string {
  return readFileSync(
    join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, name),
    'utf8',
  );
}

describe('ProspectsResearchCsvParseService', () => {
  const service = new ProspectsResearchCsvParseService(
    new ProspectsResearchCsvTemplateService(),
  );

  it('parses research-row-valid.v1.csv with a schema-valid data row', () => {
    const outcome = service.parseUtf8(fixtureExample('research-row-valid.v1.csv'));
    expect(outcome.header.errors).toHaveLength(0);
    expect(outcome.rows).toHaveLength(1);
    expect(outcome.rows[0]!.valid).toBe(true);
    expect(outcome.rows[0]!.normalized.company_name).toBe('Beispiel Autovermietung GmbH');
    expect(outcome.rows[0]!.normalized.business_type).toBe('RENTAL');
    expect(outcome.rows[0]!.normalized.country).toBe('DE');
  });

  it('surfaces schema errors for research-row-invalid.v1.csv', () => {
    const outcome = service.parseUtf8(fixtureExample('research-row-invalid.v1.csv'));
    expect(outcome.header.errors).toHaveLength(0);
    expect(outcome.rows).toHaveLength(1);
    expect(outcome.rows[0]!.valid).toBe(false);
    const codes = outcome.rows[0]!.errors.map((e) => e.code);
    expect(codes).toContain('PRS_CSV_ROW_SCHEMA');
  });

  it('reports header column count mismatch', () => {
    const header = 'company_name,business_type';
    const outcome = service.parseUtf8(`${header}\nAcme,RENTAL`);
    expect(outcome.header.errors.some((e) => e.code === 'PRS_CSV_HEADER_COLUMN_COUNT')).toBe(
      true,
    );
    expect(outcome.header.names).toHaveLength(2);
  });

  it('reports row column count mismatch', () => {
    const headerLine = service.getCanonicalHeaderNames().join(',');
    const shortRow = 'only,three,cells';
    const outcome = service.parseUtf8(`${headerLine}\n${shortRow}`);
    expect(outcome.header.errors).toHaveLength(0);
    expect(outcome.rows[0]!.valid).toBe(false);
    expect(outcome.rows[0]!.errors[0]!.code).toBe('PRS_CSV_ROW_COLUMN_COUNT');
  });

  it('warns on unknown header columns by default', () => {
    const canonical = [...service.getCanonicalHeaderNames()];
    const replaced = [...canonical];
    replaced[replaced.length - 1] = 'extra_unknown_col';
    const headerLine = replaced.join(',');
    const cells = replaced.map((col: string) =>
      col === 'company_name' ? 'Acme GmbH' : col === 'business_type' ? 'RENTAL' : '',
    );
    const outcome = service.parseUtf8(`${headerLine}\n${cells.join(',')}`);
    expect(
      outcome.header.warnings.some((w) => w.code === 'PRS_CSV_HEADER_UNKNOWN_COLUMN'),
    ).toBe(true);
    expect(outcome.header.errors).toHaveLength(0);
  });

  it('fails unknown headers when strictHeaders is true', () => {
    const canonical = [...service.getCanonicalHeaderNames()];
    const replaced = [...canonical];
    replaced[replaced.length - 1] = 'extra_unknown_col';
    const headerLine = replaced.join(',');
    const cells = replaced.map((col: string) =>
      col === 'company_name' ? 'Acme GmbH' : col === 'business_type' ? 'RENTAL' : '',
    );
    const outcome = service.parseUtf8(`${headerLine}\n${cells.join(',')}`, {
      strictHeaders: true,
    });
    expect(
      outcome.header.errors.some((e) => e.code === 'PRS_CSV_HEADER_UNKNOWN_COLUMN'),
    ).toBe(true);
  });

  it('documents canonical 46-column template', () => {
    expect(service.getCanonicalHeaderNames()).toHaveLength(PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT);
  });
});