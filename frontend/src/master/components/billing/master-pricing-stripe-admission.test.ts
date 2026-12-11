import { describe, expect, it } from 'vitest';
import {
  isCatalogVersionMappable,
  isStripeModeRuntimeAligned,
} from './master-pricing-stripe-admission';

describe('master-pricing-stripe-admission', () => {
  it('allows catalog mapping only for published or scheduled versions', () => {
    expect(isCatalogVersionMappable('PUBLISHED')).toBe(true);
    expect(isCatalogVersionMappable('SCHEDULED')).toBe(true);
    expect(isCatalogVersionMappable('DRAFT')).toBe(false);
    expect(isCatalogVersionMappable('ARCHIVED')).toBe(false);
  });

  it('denies cross-mode Stripe actions when runtime mode differs', () => {
    expect(isStripeModeRuntimeAligned('TEST', 'TEST')).toBe(true);
    expect(isStripeModeRuntimeAligned('LIVE', 'LIVE')).toBe(true);
    expect(isStripeModeRuntimeAligned('LIVE', 'TEST')).toBe(false);
    expect(isStripeModeRuntimeAligned('TEST', null)).toBe(false);
  });
});