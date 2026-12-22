import type {
  CBE_DISCOUNT_PROJECTION_V1,
  CBE_LIFECYCLE_COMMAND_RESULT_V1,
  CBE_LIFECYCLE_COMMAND_V1,
  CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
} from './cbe-schema-versions';

export type CbeEventOrigin =
  | 'LIFECYCLE'
  | 'WEBHOOK'
  | 'OUTBOUND_SYNC'
  | 'RECONCILIATION'
  | 'MANUAL_OPERATOR';

export type CbeLifecycleCommandName =
  | 'ApplyStripeSubscriptionProjection'
  | 'MarkPastDue'
  | 'ClearPastDue'
  | 'AcknowledgeScheduledCancel'
  | 'AcknowledgeTerminalCancel'
  | 'SyncProviderIdentifiers';

export interface CbeLifecycleCommandV1 {
  schemaVersion: typeof CBE_LIFECYCLE_COMMAND_V1;
  commandName: CbeLifecycleCommandName;
  idempotencyKey: string;
  correlationId: string;
  stripeEventId?: string;
  organizationId: string;
  billingSubscriptionId: string;
  stripeSubscriptionId?: string;
  eventOrigin: CbeEventOrigin;
  requestedAt: string;
  payload?: Record<string, unknown>;
  providerFinancialFacts?: Record<string, unknown>;
}

export type CbeLifecycleCommandResultStatus = 'ACCEPTED' | 'REJECTED' | 'DUPLICATE' | 'DEFERRED';

export interface CbeLifecycleCommandResultV1 {
  schemaVersion: typeof CBE_LIFECYCLE_COMMAND_RESULT_V1;
  correlationId: string;
  status: CbeLifecycleCommandResultStatus;
  rejectCode?: string;
  outboxEventIds?: string[];
  lockVersion?: number;
}

export interface CbeSubscriptionChangedOutboxPayloadV1 {
  schemaVersion: typeof CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1;
  eventType: 'SUBSCRIPTION_CHANGED';
  aggregateId: string;
  organizationId: string;
  billingSubscriptionId: string;
  eventOrigin: CbeEventOrigin;
  sequence: number;
  correlationId?: string;
  idempotencyKey?: string;
  commercialSnapshot?: Record<string, unknown>;
  skipOutboundSync?: boolean;
}

export type CbeDiscountProjectionOperation =
  | 'CREATE_COUPON'
  | 'ATTACH'
  | 'UPDATE'
  | 'DETACH'
  | 'EXPIRE'
  | 'RECONCILE_DRIFT';

export interface CbeDiscountProjectionCommandV1 {
  schemaVersion: typeof CBE_DISCOUNT_PROJECTION_V1;
  operation: CbeDiscountProjectionOperation;
  idempotencyKey: string;
  revision: number;
  correlationId?: string;
  billingDiscountId: string;
  billingSubscriptionId: string;
  organizationId: string;
  commercialClassification?: string;
  percentOff?: number;
  amountOffMinor?: number;
  currency?: string;
  validFrom?: string;
  validTo?: string | null;
  itemScopes?: string[];
  failSafeBlockCharges?: boolean;
}