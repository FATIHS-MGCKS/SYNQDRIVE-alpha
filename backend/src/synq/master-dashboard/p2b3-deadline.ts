/**
 * Caller-side deadline enforcement for Master Dashboard composer (P2B.3).
 * Promise.race budgets are not transport cancellation unless callers pass AbortSignal downstream.
 */
import { monotonicNowMs } from './p2b3-monotonic-clock';
import {
  DashboardDependencyAdmission,
  OperationalDependencyAdmissionError,
  getDashboardDependencyAdmission,
} from './p2b3-dependency-admission';
import type { MasterDashboardP2b3Budget } from './p2b3-deadline-budget.config';

export const P2B3_CALLER_DEADLINE_MARKER = 'timeout' as const;
export const P2B3_ADMISSION_BUSY_MARKER = 'admission_unavailable' as const;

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
  if (err instanceof OperationalDependencyAdmissionError) {
    return P2B3_ADMISSION_BUSY_MARKER;
  }
  return String((err as Error)?.message ?? err);
}

export interface ComposerDeadlineContext {
  readonly startedAtMs: number;
  readonly deadlineAtMs: number;
  readonly budgetMs: number;
  elapsedMs(): number;
  remainingMs(): number;
  childBudgetMs(requestedMs: number): number;
  isExhausted(): boolean;
}

export function createComposerDeadline(budgetMs: number): ComposerDeadlineContext {
  const startedAtMs = monotonicNowMs();
  const deadlineAtMs = startedAtMs + budgetMs;
  return {
    startedAtMs,
    deadlineAtMs,
    budgetMs,
    elapsedMs: () => Math.max(0, monotonicNowMs() - startedAtMs),
    remainingMs: () => Math.max(0, deadlineAtMs - monotonicNowMs()),
    childBudgetMs: (requestedMs: number) =>
      Math.max(0, Math.min(requestedMs, deadlineAtMs - monotonicNowMs())),
    isExhausted: () => deadlineAtMs - monotonicNowMs() <= 0,
  };
}

function swallowLateCompletion<T>(workPromise: Promise<T>): void {
  void workPromise.catch(() => {
    /* late completion after caller deadline — TIME16 */
  });
}

function effectiveBudgetMs(budgetMs: number, composer?: ComposerDeadlineContext): number {
  if (!composer) return budgetMs;
  return composer.childBudgetMs(budgetMs);
}

function releaseAfterWorkSettles<T>(rawWork: Promise<T>, release: () => void): void {
  void rawWork.then(
    () => release(),
    () => release(),
  );
}

async function raceCallerDeadline<T>(
  dependency: string,
  effectiveMs: number,
  rawWork: Promise<T>,
  composer?: ComposerDeadlineContext,
): Promise<T> {
  const afterCallerDeadline = { value: false };
  const racing = new Promise<T>((resolve, reject) => {
    void rawWork.then(
      (value) => {
        if (afterCallerDeadline.value) {
          swallowLateCompletion(Promise.resolve(value));
          return;
        }
        resolve(value);
      },
      (err: unknown) => {
        if (afterCallerDeadline.value) {
          swallowLateCompletion(Promise.reject(err));
          return;
        }
        reject(err);
      },
    );
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadlinePromise = new Promise<never>((_, reject) => {
    const parentRemaining = composer
      ? Math.max(0, composer.deadlineAtMs - monotonicNowMs())
      : effectiveMs;
    const waitMs = Math.min(effectiveMs, parentRemaining);
    if (waitMs <= 0) {
      reject(new OperationalDependencyDeadlineError(dependency));
      return;
    }
    timer = setTimeout(() => reject(new OperationalDependencyDeadlineError(dependency)), waitMs);
  });

  try {
    return await Promise.race([racing, deadlinePromise]);
  } finally {
    afterCallerDeadline.value = true;
    if (timer !== undefined) clearTimeout(timer);
    void rawWork.catch(() => undefined);
  }
}

/** Composer outer deadline only — no per-replica dependency admission (OD-P2B-14 scope). */
export async function withComposerCallerDeadline<T>(
  dependency: string,
  budgetMs: number,
  work: () => Promise<T>,
  options?: { composer?: ComposerDeadlineContext },
): Promise<T> {
  const effectiveMs = effectiveBudgetMs(budgetMs, options?.composer);
  if (effectiveMs <= 0) {
    throw new OperationalDependencyDeadlineError(dependency);
  }
  let rawWork: Promise<T>;
  try {
    rawWork = work();
  } catch (err) {
    throw err;
  }
  return raceCallerDeadline(dependency, effectiveMs, rawWork, options?.composer);
}

export async function withCallerDeadline<T>(
  dependency: string,
  budgetMs: number,
  work: () => Promise<T>,
  options?: { composer?: ComposerDeadlineContext; admission?: DashboardDependencyAdmission },
): Promise<T> {
  const admission = options?.admission ?? getDashboardDependencyAdmission();
  const effectiveMs = effectiveBudgetMs(budgetMs, options?.composer);
  if (effectiveMs <= 0) {
    throw new OperationalDependencyDeadlineError(dependency);
  }

  admission.tryAcquire(dependency);
  let released = false;
  const releaseOnce = () => {
    if (released) return;
    released = true;
    admission.release(dependency);
  };

  let rawWork: Promise<T>;
  try {
    rawWork = work();
  } catch (syncErr) {
    releaseOnce();
    throw syncErr;
  }

  releaseAfterWorkSettles(rawWork, releaseOnce);
  return raceCallerDeadline(dependency, effectiveMs, rawWork, options?.composer);
}

export async function withCallerDeadlineAndSignal<T>(
  dependency: string,
  budgetMs: number,
  work: (signal: AbortSignal) => Promise<T>,
  options?: { composer?: ComposerDeadlineContext; admission?: DashboardDependencyAdmission },
): Promise<T> {
  const effectiveMs = effectiveBudgetMs(budgetMs, options?.composer);
  if (effectiveMs <= 0) {
    throw new OperationalDependencyDeadlineError(dependency);
  }

  const controller = new AbortController();
  return withCallerDeadline(
    dependency,
    effectiveMs,
    () => work(controller.signal),
    options,
  ).finally(() => {
    if (!controller.signal.aborted) {
      try {
        controller.abort('caller-deadline');
      } catch {
        /* ignore */
      }
    }
  });
}

export type ResolvedMasterDashboardP2b3Budgets = MasterDashboardP2b3Budget;