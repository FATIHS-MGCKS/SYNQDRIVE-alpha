import { ProspectAiResearchJobStatus } from '@prisma/client';
import { ProspectAiResearchApplyConfirmService } from './prospect-ai-research-apply-confirm.service';
import { ProspectAiResearchApplyPreviewService } from './prospect-ai-research-apply-preview.service';
import { ProspectAiResearchReviewService } from './prospect-ai-research-review.service';

describe('ProspectAiResearchApplyConfirmService', () => {
  it('replays durable idempotency without double update', async () => {
    const prisma = {
      prospectAiResearchJob: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'job-1',
          prospectId: 'p1',
          status: ProspectAiResearchJobStatus.COMPLETED,
          failureDetail: JSON.stringify({
            appliedFieldKeys: ['website'],
            skippedFieldKeys: [],
            blockedFieldKeys: [],
          }),
          applyConfirmIdempotencyKey: 'idem-1',
        }),
      },
      $transaction: jest.fn(),
    };
    const previewService = {
      getStoredPreview: jest.fn(),
    } as unknown as ProspectAiResearchApplyPreviewService;
    const review = {
      assertApplySurfaceEnabled: jest.fn(),
    } as unknown as ProspectAiResearchReviewService;
    const service = new ProspectAiResearchApplyConfirmService(
      prisma as never,
      previewService,
      review,
    );
    const result = await service.confirm(
      {
        previewId: 'preview-1',
        revisionToken: 'a'.repeat(64),
        jobId: 'job-1',
        lockVersion: 1,
      },
      'idem-1',
    );
    expect(result.appliedFieldKeys).toEqual(['website']);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});