export const TENANT_INVOICE_MIRROR_FORBIDDEN_RESPONSE_KEYS = [
  'stripeInvoiceId',
  'subscriptionId',
  'customerSnapshotJson',
  'companySnapshotJson',
  'billingAddressJson',
  'taxIdSnapshot',
] as const;

const CAT04_FULL_PAN_SAMPLE = '4242424242424242';

/** Returns human-readable CAT-04 violations for contract tests (T0/T1). */
export function findTenantInvoiceMirrorCat04Violations(payload: unknown): string[] {
  const violations: string[] = [];
  const serialized = JSON.stringify(payload ?? null);
  if (serialized.includes(CAT04_FULL_PAN_SAMPLE)) {
    violations.push('full-pan-digits');
  }
  if (/"cvc"\s*:/i.test(serialized)) {
    violations.push('cvc-field');
  }
  if (/"pan"\s*:/i.test(serialized)) {
    violations.push('pan-field');
  }
  if (/cardNumber|card_number/i.test(serialized)) {
    violations.push('card-number-field');
  }
  for (const key of TENANT_INVOICE_MIRROR_FORBIDDEN_RESPONSE_KEYS) {
    if (serialized.includes(`"${key}"`)) {
      violations.push(`forbidden-key:${key}`);
    }
  }
  return violations;
}