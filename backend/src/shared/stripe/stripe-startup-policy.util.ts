export const STRIPE_STARTUP_POLICY_ERROR = {
  REQUIRED_IN_PRODUCTION: 'STRIPE_REQUIRED_IN_PRODUCTION_UNMET',
} as const;

export class StripeStartupPolicyViolationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'StripeStartupPolicyViolationError';
    this.code = code;
  }
}

export function resolveStripeRequiredInProduction(
  raw: string | undefined | null,
): boolean {
  return raw?.trim().toLowerCase() === 'true';
}

/**
 * Optional fail-closed boot guard (STI-F022): when enabled in production,
 * refuse startup without STRIPE_SECRET_KEY.
 */
export function validateStripeStartupPolicyOrThrow(input: {
  nodeEnv: string;
  secretKey: string;
  requireStripeInProduction: boolean;
}): void {
  const nodeEnv = input.nodeEnv?.trim().toLowerCase() || 'development';
  if (nodeEnv !== 'production') {
    return;
  }
  if (!input.requireStripeInProduction) {
    return;
  }
  if (input.secretKey?.trim()) {
    return;
  }
  throw new StripeStartupPolicyViolationError(
    STRIPE_STARTUP_POLICY_ERROR.REQUIRED_IN_PRODUCTION,
    'STRIPE_REQUIRED_IN_PRODUCTION=true but STRIPE_SECRET_KEY is missing — aborting startup.',
  );
}