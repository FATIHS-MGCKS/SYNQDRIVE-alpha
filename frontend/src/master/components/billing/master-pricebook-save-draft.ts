import { requestResult } from '../../../lib/api';
import type { AdminBillingPriceVersionDto } from '../../types/admin-billing.types';
import type { SaveDraftPriceVersionBody } from './master-pricebook-draft-model';

export type SaveDraftOutcome =
  | { kind: 'success'; version: AdminBillingPriceVersionDto }
  | { kind: 'revision_required' }
  | { kind: 'stale_revision'; serverSnapshot?: AdminBillingPriceVersionDto }
  | { kind: 'error'; message: string };

type MutationErrorBody = {
  code?: string;
  message?: string;
  serverSnapshot?: AdminBillingPriceVersionDto;
};

export async function saveDraftPriceVersionComposite(
  versionId: string,
  body: SaveDraftPriceVersionBody,
): Promise<SaveDraftOutcome> {
  const result = await requestResult<AdminBillingPriceVersionDto>(
    `/admin/billing/price-versions/${versionId}/draft`,
    {
      method: 'PUT',
      body: JSON.stringify(body),
    },
  );

  if (result.ok && result.data) {
    return { kind: 'success', version: result.data };
  }

  const errorBody = result.errorBody as MutationErrorBody | undefined;
  const code = errorBody?.code;

  if (result.status === 428 || code === 'DRAFT_REVISION_REQUIRED') {
    return { kind: 'revision_required' };
  }

  if (code === 'STALE_DRAFT_REVISION') {
    return {
      kind: 'stale_revision',
      serverSnapshot: errorBody?.serverSnapshot,
    };
  }

  return {
    kind: 'error',
    message: result.errorMessage ?? errorBody?.message ?? 'Save failed',
  };
}