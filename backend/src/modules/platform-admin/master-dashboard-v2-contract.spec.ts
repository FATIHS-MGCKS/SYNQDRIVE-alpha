import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'fs';
import { join } from 'path';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { masterDashboardActionCenterReaderMock } from './testing/master-dashboard-action-center-reader.mock';
import { masterDashboardProcessingReaderMock } from './testing/master-dashboard-processing-reader.mock';
import { masterDashboardResilienceReaderMock } from './testing/master-dashboard-resilience-reader.mock';

const repoRoot = join(process.cwd(), '..');

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

describe('master-dashboard-v2-contract (P3-CON-01)', () => {
  const schema = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/sections/envelope.schema.json',
  );
  const fixture = readJson(
    'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/envelope.scaffold.v1.json',
  );

  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema as object);

  it('validates published envelope.schema.json v1.0.0 fixture', () => {
    const ok = validate(fixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validate.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates action-center.section.v1.json against action-center.schema.json', () => {
    const actionCenterSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/action-center.schema.json',
    );
    const actionCenterFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/action-center.section.v1.json',
    );
    const validateActionCenter = ajv.compile(actionCenterSchema as object);
    const ok = validateActionCenter(actionCenterFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateActionCenter.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates processing.section.v1.json against processing.schema.json', () => {
    const processingSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/processing.schema.json',
    );
    const processingFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/processing.section.v1.json',
    );
    const validateProcessing = ajv.compile(processingSchema as object);
    const ok = validateProcessing(processingFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateProcessing.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates historical-aggregate-value.v1.json against historical-aggregate-value.v1.schema.json (P7-PR2)', () => {
    const aggregateSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/historical/historical-aggregate-value.v1.schema.json',
    );
    const aggregateFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/historical-aggregate-value.v1.json',
    );
    const validateAggregate = ajv.compile(aggregateSchema as object);
    const ok = validateAggregate(aggregateFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateAggregate.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates historical-series.v1.json against historical-series.schema.json (P7-PR5)', () => {
    const aggregateSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/historical/historical-aggregate-value.v1.schema.json',
    );
    const aggregateSchemaId =
      'https://synqdrive.eu/schemas/master-dashboard-v2/historical-aggregate-value.v1.json';
    if (!ajv.getSchema(aggregateSchemaId)) {
      ajv.addSchema(aggregateSchema as object);
    }
    const seriesSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/historical-series.schema.json',
    );
    const seriesFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/historical-series.v1.json',
    );
    const validateSeries = ajv.compile(seriesSchema as object);
    const ok = validateSeries(seriesFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateSeries.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates historical-fact-record.v1.json against historical-fact-record.v1.schema.json (P7-PR1)', () => {
    const historicalSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/historical/historical-fact-record.v1.schema.json',
    );
    const historicalFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/historical-fact-record.v1.json',
    );
    const validateHistorical = ajv.compile(historicalSchema as object);
    const ok = validateHistorical(historicalFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateHistorical.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates resilience.section.v1.json against resilience.schema.json', () => {
    const resilienceSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/resilience.schema.json',
    );
    const resilienceFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/resilience.section.v1.json',
    );
    const validateResilience = ajv.compile(resilienceSchema as object);
    const ok = validateResilience(resilienceFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateResilience.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates financial.section.v1.json against financial.schema.json', () => {
    const financialSchema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/sections/financial.schema.json',
    );
    const financialFixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/financial.section.v1.json',
    );
    const validateFinancial = ajv.compile(financialSchema as object);
    const ok = validateFinancial(financialFixture);
    if (!ok) {
      throw new Error(ajv.errorsText(validateFinancial.errors));
    }
    expect(ok).toBe(true);
  });

  it('validates scaffold composer output against envelope schema', () => {
    const reader = {
      readTechnicalConnectivitySection: jest.fn(),
    };
    const executiveReader = { readExecutiveSection: jest.fn() };
    const organizationsReader = { readOrganizationsSection: jest.fn() };
    const identitiesReader = { readIdentitiesSection: jest.fn() };
    const fleetReader = { readFleetSection: jest.fn() };
    const financialReader = { readBillingSnapshotSection: jest.fn() };
    const composer = new MasterDashboardReadModelComposer(
      reader as any,
      executiveReader as any,
      organizationsReader as any,
      identitiesReader as any,
      fleetReader as any,
      financialReader as any,
      masterDashboardActionCenterReaderMock() as any,
      masterDashboardProcessingReaderMock() as any,
      masterDashboardResilienceReaderMock() as any,
    );
    const envelope = composer.composeScaffoldEnvelope({
      correlationId: 'md-v2-composer-unit-test',
      now: new Date('2026-12-10T16:30:00.000Z'),
    });
    const ok = validate(envelope);
    if (!ok) {
      throw new Error(ajv.errorsText(validate.errors));
    }
    expect(envelope.contractVersion).toBe('1.0.0');
  });
});