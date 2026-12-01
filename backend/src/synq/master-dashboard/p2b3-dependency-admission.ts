/**
 * Bounded in-flight admission for non-cancellable dashboard dependency work (P2B.3 FIX03).
 * Slots are held until work completes — caller timeout does not release the slot.
 */
export class OperationalDependencyAdmissionError extends Error {
  readonly kind = 'admission' as const;
  readonly dependency: string;

  constructor(dependency: string) {
    super(`${dependency}_admission_unavailable`);
    this.name = 'OperationalDependencyAdmissionError';
    this.dependency = dependency;
  }
}

export class DashboardDependencyAdmission {
  private readonly inFlight = new Map<string, number>();

  constructor(private readonly maxInFlightPerDependency: number) {}

  getInFlight(dependency: string): number {
    return this.inFlight.get(dependency) ?? 0;
  }

  async run<T>(dependency: string, work: () => Promise<T>): Promise<T> {
    const current = this.inFlight.get(dependency) ?? 0;
    if (current >= this.maxInFlightPerDependency) {
      throw new OperationalDependencyAdmissionError(dependency);
    }
    this.inFlight.set(dependency, current + 1);
    try {
      return await work();
    } finally {
      const next = (this.inFlight.get(dependency) ?? 1) - 1;
      if (next <= 0) {
        this.inFlight.delete(dependency);
      } else {
        this.inFlight.set(dependency, next);
      }
    }
  }
}

let admissionSingleton: DashboardDependencyAdmission = new DashboardDependencyAdmission(1);

export function configureDashboardDependencyAdmission(maxInFlight: number): DashboardDependencyAdmission {
  admissionSingleton = new DashboardDependencyAdmission(maxInFlight);
  return admissionSingleton;
}

export function getDashboardDependencyAdmission(): DashboardDependencyAdmission {
  return admissionSingleton;
}

export function __resetDashboardDependencyAdmissionForTests(): void {
  admissionSingleton = new DashboardDependencyAdmission(1);
}