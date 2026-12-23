/**
 * Injectable Stripe network boundary for certification harness.
 * Default implementation performs zero outbound calls (CI-safe).
 */

export interface StripeTestModeCertNetworkPort {
  readonly attemptedOutboundCalls: number;
  /** Invoked only when execute mode is authorized; default noop increments counter only in tests via spy. */
  invokeLiveScenarioStep(scenarioId: string, stepIndex: number): Promise<{ requestId: string | null }>;
}

export class NoopStripeTestModeCertNetworkPort implements StripeTestModeCertNetworkPort {
  attemptedOutboundCalls = 0;

  async invokeLiveScenarioStep(_scenarioId: string, _stepIndex: number): Promise<{ requestId: string | null }> {
    this.attemptedOutboundCalls += 1;
    throw new Error(
      'Stripe Test Mode live network port is not configured — harness remains plan-only (STI-P2-PR-024)',
    );
  }
}

export const defaultStripeTestModeCertNetworkPort: StripeTestModeCertNetworkPort =
  new NoopStripeTestModeCertNetworkPort();