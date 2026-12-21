import type Stripe from 'stripe';

/**
 * Pinned Stripe API version for all server-side SDK clients (stripe@17.x default).
 * Must stay aligned with the Stripe Dashboard webhook endpoint API version
 * and Pricebook catalog object creation version (STI-F001).
 */
export const PINNED_STRIPE_API_VERSION = '2025-02-24.acacia' as Stripe.LatestApiVersion;