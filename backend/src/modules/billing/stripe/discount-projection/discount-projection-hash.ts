import { createHash } from 'crypto';
import type { CbeDiscountProjectionCommandV1 } from '../../contracts/cbe';
import type { ResolvedDiscountProjectionMapping } from './discount-projection-mapping';

export function computeDiscountIntentHash(input: {
  command: CbeDiscountProjectionCommandV1;
  mapping: ResolvedDiscountProjectionMapping;
}): string {
  const payload = {
    billingDiscountId: input.command.billingDiscountId,
    revision: input.command.revision,
    operation: input.command.operation,
    percentOff: input.mapping.percentOff ?? null,
    amountOffMinor: input.mapping.amountOffMinor ?? null,
    currency: input.mapping.currency ?? null,
    validTo: input.command.validTo ?? null,
    kind: input.mapping.kind,
  };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function buildStripeSubscriptionProjectionMetadata(input: {
  status: string;
  hash: string;
  revision: number;
}): Record<string, string> {
  return {
    synqdriveDiscountProjectionStatus: input.status,
    synqdriveDiscountProjectionHash: input.hash,
    synqdriveDiscountProjectedRevision: String(input.revision),
  };
}