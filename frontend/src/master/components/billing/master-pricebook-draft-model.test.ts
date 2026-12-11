import { describe, expect, it } from 'vitest';
import {
  arePricebookDraftFormsEqual,
  clonePricebookDraftForm,
  draftFormFromVersion,
} from './master-pricebook-draft-model';

describe('master-pricebook-draft-model', () => {
  it('detects tier mode and tier row edits as dirty deltas', () => {
    const version = {
      id: 'v1',
      priceBookId: 'b1',
      versionNumber: 1,
      versionLabel: 'Draft A',
      status: 'DRAFT',
      tierMode: 'VOLUME',
      lockVersion: 2,
      effectiveFrom: null,
      tiers: [
        {
          id: 't1',
          minVehicles: 1,
          maxVehicles: 10,
          unitPriceCents: 1000,
          sortOrder: 0,
        },
      ],
    };
    const baseline = draftFormFromVersion(version, version.tiers);
    const cloned = clonePricebookDraftForm(baseline);

    expect(arePricebookDraftFormsEqual(baseline, cloned)).toBe(true);

    cloned.tierMode = 'GRADUATED';
    expect(arePricebookDraftFormsEqual(baseline, cloned)).toBe(false);

    cloned.tierMode = 'VOLUME';
    cloned.tiers[0].unitPriceCents = 2000;
    expect(arePricebookDraftFormsEqual(baseline, cloned)).toBe(false);
  });
});