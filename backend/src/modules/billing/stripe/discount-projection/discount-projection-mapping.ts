import type { CbeDiscountProjectionCommandV1 } from '../../contracts/cbe';

export const DiscountProjectionMappingKind = {
  PERCENT: 'PERCENT',
  FIXED: 'FIXED',
  FULL_PERCENT: 'FULL_PERCENT',
} as const;

export type DiscountProjectionMappingKind =
  (typeof DiscountProjectionMappingKind)[keyof typeof DiscountProjectionMappingKind];

export interface ResolvedDiscountProjectionMapping {
  kind: DiscountProjectionMappingKind;
  percentOff?: number;
  amountOffMinor?: number;
  currency?: string;
  duration: 'once' | 'repeating' | 'forever';
  durationInMonths?: number;
}

export type DiscountMappingResolveResult =
  | { ok: true; mapping: ResolvedDiscountProjectionMapping }
  | { ok: false; code: 'OPD03_UNSUPPORTED_MAPPING'; reason: string };

function hasItemScope(command: CbeDiscountProjectionCommandV1): boolean {
  return Array.isArray(command.itemScopes) && command.itemScopes.length > 0;
}

/**
 * OPD-03 validated mapping table (code registry). Unsupported combinations fail closed — no Stripe write.
 */
export function resolveDiscountProjectionMapping(
  command: CbeDiscountProjectionCommandV1,
): DiscountMappingResolveResult {
  if (hasItemScope(command)) {
    return {
      ok: false,
      code: 'OPD03_UNSUPPORTED_MAPPING',
      reason: 'LINE_ITEM_SCOPE_NOT_SUPPORTED',
    };
  }

  const hasPercent = typeof command.percentOff === 'number';
  const hasAmount = typeof command.amountOffMinor === 'number';

  if (hasPercent && hasAmount) {
    return {
      ok: false,
      code: 'OPD03_UNSUPPORTED_MAPPING',
      reason: 'PERCENT_AND_FIXED_MUTUALLY_EXCLUSIVE',
    };
  }

  if (hasPercent) {
    const percentOff = command.percentOff!;
    if (!Number.isFinite(percentOff) || percentOff < 0 || percentOff > 100) {
      return {
        ok: false,
        code: 'OPD03_UNSUPPORTED_MAPPING',
        reason: 'INVALID_PERCENT_OFF',
      };
    }
    if (percentOff === 100) {
      return {
        ok: true,
        mapping: {
          kind: DiscountProjectionMappingKind.FULL_PERCENT,
          percentOff: 100,
          duration: 'forever',
        },
      };
    }
    return {
      ok: true,
      mapping: {
        kind: DiscountProjectionMappingKind.PERCENT,
        percentOff,
        duration: 'forever',
      },
    };
  }

  if (hasAmount) {
    const amountOffMinor = command.amountOffMinor!;
    const currency = command.currency?.toUpperCase();
    if (!currency || currency.length !== 3) {
      return {
        ok: false,
        code: 'OPD03_UNSUPPORTED_MAPPING',
        reason: 'FIXED_REQUIRES_CURRENCY',
      };
    }
    if (!Number.isInteger(amountOffMinor) || amountOffMinor < 0) {
      return {
        ok: false,
        code: 'OPD03_UNSUPPORTED_MAPPING',
        reason: 'INVALID_AMOUNT_OFF',
      };
    }
    return {
      ok: true,
      mapping: {
        kind: DiscountProjectionMappingKind.FIXED,
        amountOffMinor,
        currency,
        duration: 'forever',
      },
    };
  }

  if (command.operation === 'DETACH' || command.operation === 'EXPIRE') {
    return {
      ok: true,
      mapping: {
        kind: DiscountProjectionMappingKind.PERCENT,
        percentOff: 0,
        duration: 'once',
      },
    };
  }

  return {
    ok: false,
    code: 'OPD03_UNSUPPORTED_MAPPING',
    reason: 'MISSING_DISCOUNT_AMOUNT',
  };
}