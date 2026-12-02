import { DashboardDependencyAdmission, OperationalDependencyAdmissionError } from './p2b3-dependency-admission';

describe('P2B.3 dependency admission (FIX03)', () => {
  it('holds slot until work completes after caller timeout (OD-P2B-14)', async () => {
    const gate = new DashboardDependencyAdmission(1);
    const hang = new Promise<void>(() => {});
    void gate.run('billing', () => hang);
    await expect(gate.run('billing', () => Promise.resolve('x'))).rejects.toBeInstanceOf(
      OperationalDependencyAdmissionError,
    );
    expect(gate.getInFlight('billing')).toBe(1);
  });

  it('releases slot after work settles', async () => {
    const gate = new DashboardDependencyAdmission(1);
    await gate.run('billing', async () => 'ok');
    await expect(gate.run('billing', async () => 'ok2')).resolves.toBe('ok2');
  });
});