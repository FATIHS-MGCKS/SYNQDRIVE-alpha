/**
 * Default network port for SUB-P2-PR-052 — records attempted Stripe calls without I/O (CI-safe).
 */
export interface JointAcceptanceNetworkPort {
  readonly attemptedOutboundCalls: number;
  invokeLiveStripeStep(scenarioId: string, stepIndex: number): Promise<void>;
}

export class NoopJointAcceptanceNetworkPort implements JointAcceptanceNetworkPort {
  private _attempted = 0;

  get attemptedOutboundCalls(): number {
    return this._attempted;
  }

  async invokeLiveStripeStep(_scenarioId: string, _stepIndex: number): Promise<void> {
    this._attempted += 1;
  }
}

export const defaultJointAcceptanceNetworkPort = new NoopJointAcceptanceNetworkPort();