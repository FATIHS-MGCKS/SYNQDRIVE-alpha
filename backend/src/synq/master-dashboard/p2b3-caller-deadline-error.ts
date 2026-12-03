/** P2B.3 caller deadline error type — isolated to avoid p2b3/p2b4 import cycles. */
export const P2B3_CALLER_DEADLINE_MARKER = 'timeout' as const;

export class OperationalDependencyDeadlineError extends Error {
  readonly kind = 'caller_deadline' as const;
  readonly dependency: string;

  constructor(dependency: string) {
    super(`${dependency}_caller_deadline_exceeded`);
    this.name = 'OperationalDependencyDeadlineError';
    this.dependency = dependency;
  }
}