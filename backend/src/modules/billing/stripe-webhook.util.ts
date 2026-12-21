import { BadRequestException } from '@nestjs/common';
import Stripe from 'stripe';
import { StripeEnvironmentService } from '@shared/stripe/stripe-environment.service';
import {
  STRIPE_ENVIRONMENT_ERROR,
  StripeEnvironmentViolationError,
} from '@shared/stripe/stripe-environment.util';
import {
  isSupportedStripeBillingWebhookEvent,
  StripeBillingWebhookEventType,
} from './domain/stripe-webhook-matrix';

export interface SafeStripeWebhookPayload {
  stripeEventId: string;
  type: string;
  livemode: boolean;
  created: number;
  stripeObjectId: string | null;
  objectType: string | null;
  organizationId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
  invoiceId: string | null;
  paymentIntentId: string | null;
  chargeId: string | null;
}

function readId(
  value: string | { id: string } | null | undefined,
): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id ?? null;
}

export function extractStripeObjectId(event: Stripe.Event): string | null {
  const object = event.data.object as { id?: string };
  return object?.id ?? null;
}

export function extractOrganizationIdFromMetadata(
  metadata: Stripe.Metadata | null | undefined,
): string | null {
  const orgId = metadata?.organizationId?.trim();
  return orgId || null;
}

export function buildSafeStripeWebhookPayload(
  event: Stripe.Event,
  organizationId: string | null = null,
): SafeStripeWebhookPayload {
  const object = event.data.object as unknown as Record<string, unknown>;
  const metadata =
    object && typeof object.metadata === 'object'
      ? (object.metadata as Stripe.Metadata)
      : undefined;

  return {
    stripeEventId: event.id,
    type: event.type,
    livemode: event.livemode,
    created: event.created,
    stripeObjectId: extractStripeObjectId(event),
    objectType: typeof object?.object === 'string' ? object.object : null,
    organizationId: organizationId ?? extractOrganizationIdFromMetadata(metadata),
    customerId: readId(object?.customer as string | { id: string } | null | undefined),
    subscriptionId: readId(object?.subscription as string | { id: string } | null | undefined),
    invoiceId: readId(object?.invoice as string | { id: string } | null | undefined),
    paymentIntentId: readId(
      object?.payment_intent as string | { id: string } | null | undefined,
    ),
    chargeId: readId(object?.charge as string | { id: string } | null | undefined),
  };
}

export function isBillingWebhookMatrixEvent(
  eventType: string,
): eventType is StripeBillingWebhookEventType {
  return isSupportedStripeBillingWebhookEvent(eventType);
}

export function sanitizeSafePayload(
  payload: SafeStripeWebhookPayload,
): Record<string, unknown> {
  return { ...payload };
}

export const STORED_WEBHOOK_REPLAY_EVENT_KEY = 'event' as const;

export interface StoredWebhookReplaySnapshot {
  id: string;
  type: string;
  created: number;
  livemode: boolean;
  data: { object: Record<string, unknown> };
}

/** Persist summary fields plus a replayable Stripe event snapshot (F006). */
export function buildStoredWebhookSafePayload(
  event: Stripe.Event,
  organizationId: string | null = null,
): Record<string, unknown> {
  const summary = buildSafeStripeWebhookPayload(event, organizationId);
  const object = event.data.object as unknown as Record<string, unknown>;
  return {
    ...sanitizeSafePayload(summary),
    [STORED_WEBHOOK_REPLAY_EVENT_KEY]: {
      id: event.id,
      type: event.type,
      created: event.created,
      livemode: event.livemode,
      data: { object },
    } satisfies StoredWebhookReplaySnapshot,
  };
}

export function parseReplayableStripeEvent(safePayload: unknown): Stripe.Event | null {
  if (!safePayload || typeof safePayload !== 'object') {
    return null;
  }
  const record = safePayload as Record<string, unknown>;
  const snapshot = record[STORED_WEBHOOK_REPLAY_EVENT_KEY];
  if (!snapshot || typeof snapshot !== 'object') {
    return null;
  }
  const event = snapshot as StoredWebhookReplaySnapshot;
  if (!event.id || !event.type || !event.data?.object) {
    return null;
  }
  return event as unknown as Stripe.Event;
}

/**
 * Map livemode mismatch to HTTP 400 — configuration error; Stripe should not retry (F019).
 * UNVERIFIED_RISK retained until provider retry evidence is captured.
 */
export function assertBillingWebhookLivemodeOrThrow(
  stripeEnvironment: StripeEnvironmentService,
  livemode: boolean,
): void {
  try {
    stripeEnvironment.assertWebhookLivemode(livemode);
  } catch (error) {
    if (
      error instanceof StripeEnvironmentViolationError &&
      error.code === STRIPE_ENVIRONMENT_ERROR.WEBHOOK_LIVEMODE_MISMATCH
    ) {
      throw new BadRequestException({
        code: STRIPE_ENVIRONMENT_ERROR.WEBHOOK_LIVEMODE_MISMATCH,
        message: error.message,
        stripeShouldRetry: false,
      });
    }
    throw error;
  }
}

