import { api } from '../../../lib/api';
import type { TenantPaymentMethodsDto } from './tenant-payment-methods.types';

/** Mirror read: tenant payment methods (STI-backed billing routes). */
export async function fetchTenantPaymentMethods(
  orgId: string,
  init?: RequestInit,
): Promise<TenantPaymentMethodsDto> {
  return (await api.billing.orgPaymentMethods(orgId, init)) as TenantPaymentMethodsDto;
}

export async function setTenantDefaultPaymentMethod(
  orgId: string,
  paymentMethodId: string,
): Promise<void> {
  await api.billing.orgPaymentMethodSetDefault(orgId, paymentMethodId);
}

export async function detachTenantPaymentMethod(
  orgId: string,
  paymentMethodId: string,
): Promise<void> {
  await api.billing.orgPaymentMethodDetach(orgId, paymentMethodId);
}

export interface TenantCustomerPortalSessionResult {
  url?: string;
  status?: string;
  message?: string;
}

/**
 * Customer Portal session only — no SetupIntent / Stripe Element execution in SUB scope.
 */
export async function createTenantCustomerPortalSession(
  orgId: string,
  returnUrl: string,
): Promise<TenantCustomerPortalSessionResult> {
  return (await api.billing.orgStripeCustomerPortal(orgId, returnUrl)) as TenantCustomerPortalSessionResult;
}