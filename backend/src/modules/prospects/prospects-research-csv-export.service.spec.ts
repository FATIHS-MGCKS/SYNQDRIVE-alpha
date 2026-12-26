import { Test } from '@nestjs/testing';
import { PrismaService } from '@shared/database/prisma.service';
import { BusinessType, ProspectStatus } from '@prisma/client';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';

describe('ProspectsResearchCsvExportService', () => {
  const prisma = {
    prospect: {
      findMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      update: jest.fn(),
    },
  };

  const template = {
    getHeaderLine: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    template.getHeaderLine.mockReturnValue(
      'external_research_namespace,external_research_id,export_record_ref,company_name',
    );
  });

  async function createService() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectsResearchCsvExportService,
        { provide: PrismaService, useValue: prisma },
        { provide: ProspectsResearchCsvTemplateService, useValue: template },
      ],
    }).compile();
    return moduleRef.get(ProspectsResearchCsvExportService);
  }

  it('emits server-owned export_record_ref and escapes formula cells', async () => {
    prisma.prospect.findMany.mockResolvedValue([
      {
        id: 'p1',
        exportRecordRef: 'prs-exp-server-1',
        companyName: 'Acme',
        businessType: BusinessType.RENTAL,
        website: null,
        phone: null,
        email: null,
        contactName: null,
        city: null,
        country: null,
        fleetSizeEstimate: null,
        createdAt: new Date('2026-01-01'),
        status: ProspectStatus.NEW,
        externalResearchNamespace: 'ns',
        externalResearchId: 'ext-1',
        currentAdmittedSnapshot: {
          rowPayload: {
            external_research_namespace: 'ns',
            external_research_id: 'ext-1',
            export_record_ref: 'client-spoof',
            company_name: '=evil',
          },
        },
      },
    ]);

    const service = await createService();
    const buf = await service.getResearchExportUtf8Bytes();
    const text = buf.toString('utf8');
    expect(text).toContain('export_record_ref');
    expect(text).toContain('prs-exp-server-1');
    expect(text).not.toContain('client-spoof');
    expect(text).toContain('\t=evil');
  });

  it('mints export_record_ref when missing', async () => {
    prisma.prospect.findMany.mockResolvedValue([
      {
        id: 'p2',
        exportRecordRef: null,
        companyName: 'Beta',
        businessType: BusinessType.OTHER,
        website: null,
        phone: '+4930123456789',
        email: null,
        contactName: null,
        city: 'Berlin',
        country: 'DE',
        fleetSizeEstimate: null,
        createdAt: new Date('2026-01-02'),
        status: ProspectStatus.NEW,
        externalResearchNamespace: null,
        externalResearchId: null,
        currentAdmittedSnapshot: null,
      },
    ]);
    prisma.prospect.update.mockResolvedValue({
      id: 'p2',
      exportRecordRef: 'prs-exp-export:minted',
    });
    const service = await createService();
    const text = (await service.getResearchExportUtf8Bytes()).toString('utf8');
    expect(prisma.prospect.update).toHaveBeenCalled();
    expect(text).toContain('prs-exp-export:minted');
    expect(text).toContain('Beta');
  });
});