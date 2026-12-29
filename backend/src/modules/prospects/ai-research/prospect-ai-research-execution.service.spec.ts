import { ProspectAiResearchExecutionService } from './prospect-ai-research-execution.service';

describe('ProspectAiResearchExecutionService', () => {
  const configOff = { executionEnabled: false, executionReconcileEurMicros: 1n };
  const configOn = { executionEnabled: true, executionReconcileEurMicros: 1n };

  function build(
    opts: {
      config?: typeof configOff;
      prospect?: Record<string, unknown> | null;
      llmConfigured?: boolean;
      llmJson?: Record<string, unknown> | null;
      llmThrows?: boolean;
    } = {},
  ) {
    const prisma = {
      prospect: {
        findUnique: jest.fn().mockResolvedValue(
          opts.prospect === undefined
            ? {
                id: 'p1',
                companyName: 'Acme Rent',
                businessType: 'RENTAL_COMPANY',
                website: 'https://example.com',
                phone: null,
                email: null,
                contactName: null,
                city: 'Berlin',
                country: 'DE',
                fleetSizeEstimate: 10,
                notes: null,
                archivedAt: null,
              }
            : opts.prospect,
        ),
      },
    };
    const llm = {
      isConfigured: jest.fn().mockReturnValue(opts.llmConfigured ?? true),
      completeJson: jest.fn().mockImplementation(async () => {
        if (opts.llmThrows) {
          throw new Error('mock_llm_failure');
        }
        return { data: opts.llmJson ?? null };
      }),
    };
    const service = new ProspectAiResearchExecutionService(
      prisma as never,
      llm as never,
      (opts.config ?? configOff) as never,
    );
    return { service, prisma, llm };
  }

  it('returns execution_disabled when gate off', async () => {
    const { service, llm } = build();
    const result = await service.execute({
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
    });
    expect(result).toEqual({ kind: 'execution_disabled' });
    expect(llm.completeJson).not.toHaveBeenCalled();
  });

  it('returns provider_not_configured when gate on but LLM not configured', async () => {
    const { service, llm } = build({ config: configOn, llmConfigured: false });
    const result = await service.execute({
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
    });
    expect(result).toEqual({ kind: 'provider_not_configured' });
    expect(llm.completeJson).not.toHaveBeenCalled();
  });

  it('calls mocked completeJson and parses proposal when gate on', async () => {
    const { service, llm } = build({
      config: configOn,
      llmJson: {
        summary: 'Enrichment brief',
        fieldProposals: [
          {
            fieldKey: 'website',
            proposedValue: 'https://acme.example',
            confidence: 'high',
            rationale: 'Matches company name',
          },
        ],
        unresolvedFlags: ['phone_unverified'],
      },
    });
    const result = await service.execute({
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
    });
    expect(llm.completeJson).toHaveBeenCalledTimes(1);
    expect(result.kind).toBe('proposal_ready');
    if (result.kind === 'proposal_ready') {
      expect(result.proposal.schemaVersion).toBe(1);
      expect(result.proposal.prospectId).toBe('p1');
      expect(result.proposal.fieldProposals).toHaveLength(1);
      expect(result.reconcileEurMicros).toBe(1n);
    }
  });

  it('returns llm_failure when mocked gateway throws', async () => {
    const { service } = build({ config: configOn, llmThrows: true });
    const result = await service.execute({
      prospectId: 'p1',
      flow: 'C',
      inputRevision: 'rev-2',
    });
    expect(result).toEqual({ kind: 'llm_failure', detail: 'mock_llm_failure' });
  });
});