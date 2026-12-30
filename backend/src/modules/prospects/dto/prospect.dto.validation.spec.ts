import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BusinessType, ProspectStatus } from '@prisma/client';
import {
  CreateProspectDto,
  ImportProspectRowDto,
  ListProspectsQueryDto,
  PROSPECTS_VALIDATION_PIPE_OPTIONS,
  UpdateProspectDto,
} from './index';
import {
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
} from './prospect-crm-guard.pipe';
import { ImportProspectsValidationPipe } from './import-prospects-validation.pipe';
import { ProspectResearchRowPayloadGuardPipe } from './prospect-research-row-payload-guard.pipe';

const validateOpts = {
  whitelist: PROSPECTS_VALIDATION_PIPE_OPTIONS.whitelist,
  forbidNonWhitelisted: PROSPECTS_VALIDATION_PIPE_OPTIONS.forbidNonWhitelisted,
};

async function validateDto<T extends object>(cls: new () => T, plain: object) {
  const dto = plainToInstance(cls, plain);
  return validate(dto, validateOpts);
}

describe('Prospect DTO validation (PRS-U-P3-003)', () => {
  it('accepts minimal manual create', async () => {
    const errors = await validateDto(CreateProspectDto, {
      companyName: 'Acme GmbH',
      businessType: BusinessType.RENTAL,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects empty companyName on create', async () => {
    const errors = await validateDto(CreateProspectDto, {
      companyName: '   ',
      businessType: BusinessType.RENTAL,
    });
    expect(errors.some((e) => e.property === 'companyName')).toBe(true);
  });

  it('rejects unknown keys on update (forbidNonWhitelisted)', async () => {
    const errors = await validateDto(UpdateProspectDto, {
      convertedOrgId: '11111111-1111-1111-1111-111111111111',
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects CRM status on import row DTO', async () => {
    const errors = await validateDto(ImportProspectRowDto, {
      companyName: 'X',
      businessType: BusinessType.RENTAL,
      status: ProspectStatus.QUALIFIED,
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('parses list query cursor + limit', async () => {
    const errors = await validateDto(ListProspectsQueryDto, {
      cursor: 'cursor-abc',
      limit: '50',
      status: ProspectStatus.NEW,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects list limit above 100', async () => {
    const errors = await validateDto(ListProspectsQueryDto, { limit: 101 });
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('import CRM guard pipe rejects status on row', () => {
    const pipe = new ProspectImportCrmGuardPipe();
    try {
      pipe.transform([
        { companyName: 'X', businessType: BusinessType.RENTAL, status: 'NEW' },
      ]);
      fail('expected guard to throw');
    } catch (err: unknown) {
      const response = (err as { getResponse?: () => { code?: string } }).getResponse?.();
      expect(response?.code).toBe('CRM_FIELD_PROTECTED');
    }
  });

  it('update CRM guard pipe rejects lifecycle status', () => {
    const pipe = new ProspectUpdateCrmGuardPipe();
    try {
      pipe.transform({ status: ProspectStatus.CONTACTED });
      fail('expected guard to throw');
    } catch (err: unknown) {
      const response = (err as { getResponse?: () => { code?: string } }).getResponse?.();
      expect(response?.code).toBe('CRM_FIELD_PROTECTED');
    }
  });

  it('update CRM guard pipe rejects convertedOrgId', () => {
    const pipe = new ProspectUpdateCrmGuardPipe();
    try {
      pipe.transform({ convertedOrgId: 'x' });
      fail('expected guard to throw');
    } catch (err: unknown) {
      const response = (err as { getResponse?: () => { code?: string } }).getResponse?.();
      expect(response?.code).toBe('CRM_FIELD_PROTECTED');
    }
  });

  it('research row payload guard rejects CRM status in rowPayload', () => {
    const pipe = new ProspectResearchRowPayloadGuardPipe();
    try {
      pipe.transform({
        rowPayload: { company_name: 'Acme', status: 'NEW' },
        admissionSource: 'MANUAL',
      });
      fail('expected guard to throw');
    } catch (err: unknown) {
      const response = (err as { getResponse?: () => { code?: string } }).getResponse?.();
      expect(response?.code).toBe('CRM_FIELD_PROTECTED');
    }
  });

  it('import validation pipe validates array rows', async () => {
    const pipe = new ImportProspectsValidationPipe();
    const rows = (await pipe.transform(
      [{ companyName: 'Row', businessType: BusinessType.RENTAL }],
      { type: 'body', metatype: Array, data: '' },
    )) as ImportProspectRowDto[];
    expect(rows).toHaveLength(1);
    expect(rows[0].companyName).toBe('Row');
  });
});