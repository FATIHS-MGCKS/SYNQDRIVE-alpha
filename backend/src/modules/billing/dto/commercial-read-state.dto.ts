import {
  BillingEntitlementAccessStatus,
} from '../domain/billing-entitlements';
import {
  BillingAddonKey,
  BillingProductKind,
  SubscriptionStatus,
} from '../domain/billing-domain.types';

/** Unified commercial read model for UX surfaces (SUB-P2-PR-040 / SUB-F-007). */
export interface CommercialReadStateEntitlementDto {
  status: BillingEntitlementAccessStatus;
  subscriptionStatus: SubscriptionStatus | null;
  active: boolean;
  baseProduct: typeof BillingProductKind.RENTAL | typeof BillingProductKind.FLEET | null;
  activeAddonKeys: BillingAddonKey[];
  inGracePeriod: boolean;
  gracePeriodEndsAt: string | null;
  inCommercialTrial: boolean;
  trialEndsAt: string | null;
  scheduledCancelAt: string | null;
  resolvedAt: string;
}

export interface CommercialReadStateContractDto {
  subscriptionId: string | null;
  status: SubscriptionStatus;
  cancelAtPeriodEnd: boolean;
  lockVersion: number | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  startedAt: string | null;
  cancellationScheduledAt: string | null;
  resolvedAt: string;
}

export interface CommercialReadStateDunningDto {
  organizationId: string;
  billingSubscriptionId: string;
  active: boolean;
  phase: string;
  graceAnchorAt: string | null;
  gracePeriodEndsAt: string | null;
  calendarDayOffset: number | null;
  productiveSuspensionDue: boolean;
  inProductiveGrace: boolean;
  standardGraceCalendarDays: number;
}

export type CommercialReadStateSection =
  | 'entitlement'
  | 'contract'
  | 'dunning';

export interface CommercialReadStateSectionErrorDto {
  section: CommercialReadStateSection;
  message: string;
}

/**
 * CAT-03 read-only unified snapshot — entitlement, contract, and OPD-01 dunning.
 * No Stripe execution; no financial activation.
 */
export interface CommercialReadStateDto {
  organizationId: string;
  asOf: string;
  resolvedAt: string;
  mutating: false;
  financialActivation: 'NONE';
  providerWrites: 'NONE';
  entitlement: CommercialReadStateEntitlementDto | null;
  contract: CommercialReadStateContractDto | null;
  dunning: CommercialReadStateDunningDto | null;
  sectionErrors: CommercialReadStateSectionErrorDto[];
}