import {
  DashboardDependencyAdmission,
  OperationalDependencyAdmissionError,
} from './p2b3-dependency-admission';
import {
  OperationalDependencyDeadlineError,
  withCallerDeadline,
  withComposerCallerDeadline,
} from './p2b3-deadline';
import { __resetDashboardDependencyAdmissionForTests } from './p2b3-dependency-admission';

describe('P2B.3 admission adversarial (ADV01–ADV04)', () => {
  afterEach(() => {
    __resetDashboardDependencyAdmissionForTests();
    jest.useRealTimers();
  });

  it('TIME17 repeated non-cancellable dependency timeouts do not accumulate admission resources', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);

  it('ADV01 repeated caller timeouts cannot accumulate extra admission slots', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    await expect(
      withCallerDeadline('billing', 25, () => new Promise(() => {}), { admission: gate }),
    ).rejects.toBeInstanceOf(OperationalDependencyAdmissionError);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);

  it('ADV02 admission slot remains occupied after caller timeout', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<string>(() => {});
    const timed = withCallerDeadline('billing', 35, () => hang, { admission: gate });
    await expect(timed).rejects.toBeInstanceOf(OperationalDependencyDeadlineError);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);

  it('ADV03 slot becomes available only after actual work completion', async () => {
    const gate = new DashboardDependencyAdmission(1);
    let done: (v: string) => void = () => {};
    const work = new Promise<string>((resolve) => {
      done = resolve;
    });
    void withCallerDeadline('billing', 25, () => work, { admission: gate }).catch(() => {});
    await new Promise((r) => setTimeout(r, 60));
    expect(gate.getInFlight('billing')).toBe(1);
    done('ok');
    await work;
    await new Promise((r) => setTimeout(r, 5));
    expect(gate.getInFlight('billing')).toBe(0);
  }, 10_000);

  it('ADV04 independent dependencies remain available while another is saturated', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(
      withCallerDeadline('support', 80, async () => 'support-ok', { admission: gate }),
    ).resolves.toBe('support-ok');
    expect(gate.getInFlight('billing')).toBe(1);
    expect(gate.getInFlight('support')).toBe(0);
  }, 10_000);

  it('ADV04b composer deadline path does not acquire dashboardComposer admission', async () => {
    const gate = new DashboardDependencyAdmission(1);
    void gate.run('billing', () => new Promise(() => {}));
    await expect(
      withComposerCallerDeadline('dashboardComposer', 80, async () => 'composed', { composer: undefined }),
    ).resolves.toBe('composed');
    expect(gate.getInFlight('dashboardComposer')).toBe(0);
    expect(gate.getInFlight('billing')).toBe(1);
  }, 10_000);
});