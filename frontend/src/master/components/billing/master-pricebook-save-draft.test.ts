import { describe, expect, it, vi, beforeEach } from 'vitest';
import { saveDraftPriceVersionComposite } from './master-pricebook-save-draft';
import { requestResult } from '../../../lib/api';

vi.mock('../../../lib/api', () => ({
  requestResult: vi.fn(),
}));

describe('saveDraftPriceVersionComposite', () => {
  beforeEach(() => {
    vi.mocked(requestResult).mockReset();
  });

  it('maps 428 to revision_required', async () => {
    vi.mocked(requestResult).mockResolvedValue({
      ok: false,
      status: 428,
      errorBody: { code: 'DRAFT_REVISION_REQUIRED' },
    });

    const outcome = await saveDraftPriceVersionComposite('v1', {
      lockVersion: 0,
      versionLabel: 'Draft',
      effectiveFrom: null,
      tierMode: 'VOLUME',
      tiers: [{ minVehicles: 1, sortOrder: 0 }],
    });

    expect(outcome).toEqual({ kind: 'revision_required' });
  });

  it('maps stale revision with server snapshot', async () => {
    const serverSnapshot = {
      id: 'v1',
      lockVersion: 3,
      versionLabel: 'Server',
    } as never;
    vi.mocked(requestResult).mockResolvedValue({
      ok: false,
      status: 409,
      errorBody: { code: 'STALE_DRAFT_REVISION', serverSnapshot },
    });

    const outcome = await saveDraftPriceVersionComposite('v1', {
      lockVersion: 1,
      versionLabel: 'Draft',
      effectiveFrom: null,
      tierMode: 'VOLUME',
      tiers: [],
    });

    expect(outcome).toEqual({ kind: 'stale_revision', serverSnapshot });
  });
});