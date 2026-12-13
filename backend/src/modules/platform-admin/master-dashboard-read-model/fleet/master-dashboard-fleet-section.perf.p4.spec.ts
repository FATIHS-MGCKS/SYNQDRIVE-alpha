import { MasterDashboardFleetSectionReader } from './master-dashboard-fleet-section.reader';
import {
  assertP95WithinBudget,
  computeP95Ms,
  MASTER_DASHBOARD_P4_PERF_SAMPLE_COUNT,
  MASTER_DASHBOARD_P4_PERFORMANCE_BASELINE_V1,
  MASTER_DASHBOARD_P4_PERFORMANCE_BUDGETS,
} from '../perf/master-dashboard-p4-performance-budgets';

const EVAL_AT = new Date('2026-12-12T14:00:00.000Z');

describe('P4-PR4 — fleet section reader performance (P4-PERF-01)', () => {
  it('P4-PERF-01: fleet section reader p95 within budget', async () => {
    const recent = new Date(EVAL_AT.getTime() - 60_000);
    const prisma = {
      vehicle: {
        count: jest.fn().mockResolvedValue(50),
        findMany: jest.fn().mockResolvedValue(
          Array.from({ length: 20 }, () => ({
            latestState: { lastSeenAt: recent, updatedAt: recent },
            dimoVehicle: { lastSignal: recent },
          })),
        ),
      },
    };
    const reader = new MasterDashboardFleetSectionReader(prisma as any);
    const budget = MASTER_DASHBOARD_P4_PERFORMANCE_BUDGETS.fleetSectionReader;
    const baselineP95 = MASTER_DASHBOARD_P4_PERFORMANCE_BASELINE_V1.budgets.fleetSectionReader.p95Ms;
    const samplesMs: number[] = [];

    for (let i = 0; i < MASTER_DASHBOARD_P4_PERF_SAMPLE_COUNT; i += 1) {
      const started = performance.now();
      await reader.readFleetSection({ evaluationNow: EVAL_AT });
      samplesMs.push(performance.now() - started);
    }

    assertP95WithinBudget(computeP95Ms(samplesMs), budget, baselineP95);
  });
});