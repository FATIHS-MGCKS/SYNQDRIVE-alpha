/** STI mirror read-model shapes for tenant payment methods (SUB-P2-PR-043 / CAT-03). */

export type TenantPaymentMethodBillingState =
  | 'READY'
  | 'MISSING'
  | 'REQUIRES_ACTION'
  | 'FAILED';

export interface TenantPaymentMethodDto {
  id: string;
  type: 'CARD' | 'SEPA_DEBIT' | 'OTHER';
  typeLabel: string;
  brand: string | null;
  last4: string | null;
  expMonth: number | null;
  expYear: number | null;
  bankName: string | null;
  mandateStatusLabel: string | null;
  isDefault: boolean;
  statusLabel: string;
  billingState: TenantPaymentMethodBillingState;
}

export interface TenantPaymentMethodsDto {
  configured: boolean;
  defaultMethodId: string | null;
  paymentMethods: TenantPaymentMethodDto[];
}

export type TenantBillingPaymentMethodChannel = 'integrated' | 'stripe_customer_portal';

/** SetupIntent embedded flows are STI-owned; excluded from SUB UX orchestration (CAT-03). */
export const TENANT_BILLING_PM_SETUP_INTENT_EXCLUDED = true as const;