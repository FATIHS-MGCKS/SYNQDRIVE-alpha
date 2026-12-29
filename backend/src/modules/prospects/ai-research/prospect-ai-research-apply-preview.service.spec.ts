import { ProspectAiResearchJobStatus } from '@prisma/client';
import { ProspectAiResearchApplyPreviewService } from './prospect-ai-research-apply-preview.service';
import { ProspectAiResearchReviewService } from './prospect-ai-research-review.service';

describe('ProspectAiResearchApplyPreviewService', () => {
  const proposal = {
    schemaVersion: 1 as const,
    prospectId: 'p1',
    flow: 'B' as const,
    inputRevision: 'rev-1',
    summary: 'Summary text',
    fieldProposals: [
      {
        fieldKey: 'website',
        proposedValue: 'https://new.example',
        confidence: 'high' as const,
        rationale: 'reason',
      },
      {
        fieldKey: 'status',
        proposedValue: 'CONTACTED',
        confidence: 'low' as const,
        rationale: 'crm',
      },
    ],
    unresolvedFlags: [],
  };

  function build() {
    const prisma = {
      prospectAiResearchJob: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'job-1',
          prospectId: 'p1',
          status: ProspectAiResearchJobStatus.REVIEW_REQUIRED,
          failureDetail: JSON.stringify(proposal),
        }),
      },
      prospect: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'p1',
          lockVersion: 2,
          archivedAt: null,
          companyName: 'Acme',
          businessType: 'OTHER',
          website: 'https://old.example',
          phone: null,
          email: null,
          contactName: null,
          city: null,
          country: null,
          fleetSizeEstimate: null,
          notes: null,
        }),
      },
    };
    const review = {
      assertApplySurfaceEnabled: jest.fn(),
    } as unknown as ProspectAiResearchReviewService;
    const service = new ProspectAiResearchApplyPreviewService(
      prisma as never,
      review,
    );
    return { service, prisma, review };
  }

  it('marks CRM fields blocked and research fields ready', async () => {
    const { service } = build();
    const preview = await service.previewApply('job-1');
    expect(preview.readyCount).toBe(1);
    expect(preview.blockedCount).toBe(1);
    const website = preview.fields.find((f) => f.fieldKey === 'website');
    expect(website?.status).toBe('ready');
    const status = preview.fields.find((f) => f.fieldKey === 'status');
    expect(status?.status).toBe('blocked');
    expect(status?.issueCode).toBe('CRM_FIELD_PROTECTED');
  });
});