import { buildDiscountProjectionCommand } from '../../domain/discount-projection-command';
import { resolveDiscountProjectionMapping } from './discount-projection-mapping';

describe('discount-projection-mapping (OPD-03)', () => {
  it('accepts percent and 100% mappings', () => {
    const percent = resolveDiscountProjectionMapping(
      buildDiscountProjectionCommand({
        operation: 'ATTACH',
        idempotencyKey: 'idem-discount-map-k1-rev1',
        revision: 1,
        billingDiscountId: 'c3d4e5f6-a7b8-4901-c234-567890abcdef',
        billingSubscriptionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
        organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
        percentOff: 10,
      }),
    );
    expect(percent.ok).toBe(true);

    const full = resolveDiscountProjectionMapping(
      buildDiscountProjectionCommand({
        operation: 'ATTACH',
        idempotencyKey: 'idem-discount-map-k2-rev1',
        revision: 1,
        billingDiscountId: 'd2e3f4a5-b6c7-4891-d234-567890abcdef1',
        billingSubscriptionId: 's1',
        organizationId: 'o1',
        percentOff: 100,
      }),
    );
    expect(full.ok).toBe(true);
    if (full.ok) {
      expect(full.mapping.kind).toBe('FULL_PERCENT');
    }
  });

  it('fails closed on unsupported line-item scope (ACC-JA-STI-09)', () => {
    const result = resolveDiscountProjectionMapping(
      buildDiscountProjectionCommand({
        operation: 'ATTACH',
        idempotencyKey: 'idem-discount-map-k3-rev1',
        revision: 1,
        billingDiscountId: 'e3f4a5b6-c7d8-4901-e234-567890abcdef2',
        billingSubscriptionId: 's1',
        organizationId: 'o1',
        percentOff: 10,
        itemScopes: ['item-a'],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('OPD03_UNSUPPORTED_MAPPING');
    }
  });
});