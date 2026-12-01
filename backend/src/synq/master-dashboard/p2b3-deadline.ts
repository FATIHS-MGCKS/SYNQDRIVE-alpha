/**
 * Caller-side deadline enforcement for Master Dashboard composer (P2B.3).
 * Promise.race budgets are not transport cancellation unless callers pass AbortSignal downstream.
 */
import {
  MASTER_DASHBOARD_P2B3_BUDGET,
  validateMasterDashboardP2b3Budgets,
} from './p2b3-deadline-budget.config';

const budgetValidation = validateMasterDashboardP2b3Budgets(MASTER_DASHBOARD_P2B3_BUDGET);
if (!budgetValidation.ok) {
  throw new Error(`Invalid MASTER_DASHBOARD_P2B3_BUDGET: ${budgetValidation.reason}`);
}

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

export function moduleErrorFromDependencyFailure(err: unknown): string {
  if (err instanceof OperationalDependencyDeadlineError) {
    return P2B3_CALLER_DEADLINE_MARKER;
  }
  return String((err as Error)?.message ?? err);
}

export interface ComposerDeadlineContext {
  readonly startedAtMs: number;
  readonly budgetMs: number;
  elapsedMs(): number;
  remainingMs(): number;
  childBudgetMs(requestedMs: number): number;
}

export function createComposerDeadline(
  budgetMs: number = MASTER_DASHBOARD_P2B3_BUDGET.DASHBOARD_COMPOSER_TIMEOUT_MS,
): ComposerDeadlineContext {
  const startedAtMs = monotonicNowMs();
  return {
    startedAtMs,
    budgetMs,
    elapsedMs: () => Math.max(0, monotonicNowMs() - startedAtMs),
    remainingMs: () => Math.max(0, budgetMs - Math.max(0, monotonicNowMs() - startedAtMs)),
    childBudgetMs: (requestedMs: number) =>
      Math.max(0, Math.min(requestedMs, budgetMs - Math.max(0, monotonicNowMs() - startedAtMs))),
  };
}

function monotonicNowMs(): number {
  return Date.now();
}

function swallowLateCompletion<T>(workPromise: Promise<T>): void {
  workPromise.catch(() => {
    /* late rejection after caller deadline — TIME16 */
  });
}

export async function withCallerDeadline<T>(
  dependency: string,
  budgetMs: number,
  work: () => Promise<T>,
): Promise<T> {
  if (budgetMs <= 0) {
    throw new OperationalDependencyDeadlineError(dependency);
  }

  const workPromise = work();
  swallowLateCompletion(workPromise);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadlinePromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new OperationalDependencyDeadlineError(dependency)), budgetMs);
  });

  try {
    return await Promise.race([workPromise, deadlinePromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function withCallerDeadlineAndSignal<T>(
  dependency: string,
  budgetMs: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (budgetMs <= 0) {
    throw new OperationalDependencyDeadlineError(dependency);
  }

  const controller = new AbortController();
  const workPromise = work(controller.signal);
  swallowLateCompletion(workPromise);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadlinePromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      try {
        controller.abort('caller-deadline');
      } catch {
        /* ignore */
      }
      reject(new OperationalDependencyDeadlineError(dependency));
    }, budgetMs);
  });

  try {
    return await Promise.race([workPromise, deadlinePromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}