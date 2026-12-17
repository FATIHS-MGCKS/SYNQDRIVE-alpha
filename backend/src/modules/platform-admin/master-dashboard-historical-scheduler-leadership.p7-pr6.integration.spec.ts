import { RedisDistributedLockService } from '@shared/redis/redis-distributed-lock.service';
import { SchedulerLeaderElectionService } from '@shared/scheduler-leader/scheduler-leader-election.service';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { MasterDashboardHistoricalAggregationSchedulerService } from './master-dashboard-historical/master-dashboard-historical-aggregation.scheduler.service';
import { MasterDashboardHistoricalBackfillSchedulerService } from './master-dashboard-historical/master-dashboard-historical-backfill.scheduler.service';
import { MasterDashboardHistoricalRetentionSchedulerService } from './master-dashboard-historical/master-dashboard-historical-retention.scheduler.service';

const RELEASE_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

class MemoryRedisLock {
  private store = new Map<string, { value: string; expiresAt: number }>();

  private purge(key: string) {
    const row = this.store.get(key);
    if (row && Date.now() >= row.expiresAt) this.store.delete(key);
  }

  async set(key: string, value: string, mode: string, px: number, nx?: string): Promise<'OK' | null> {
    this.purge(key);
    if (nx === 'NX' && this.store.has(key)) return null;
    void mode;
    this.store.set(key, { value, expiresAt: Date.now() + px });
    return 'OK';
  }

  async eval(script: string, _numKeys: number, key: string, ...args: string[]): Promise<number> {
    if (script === RELEASE_SCRIPT) {
      const token = args[0];
      const row = this.store.get(key);
      if (row?.value === token) {
        this.store.delete(key);
        return 1;
      }
      return 0;
    }
    return 0;
  }

  async pttl(key: string): Promise<number> {
    this.purge(key);
    const row = this.store.get(key);
    if (!row) return -2;
    return Math.max(0, row.expiresAt - Date.now());
  }

  async ping(): Promise<string> {
    return 'PONG';
  }
}

function buildElection(redis: MemoryRedisLock) {
  const config = {
    enabled: true,
    leaseMs: 30_000,
    renewIntervalMs: 10_000,
    acquireIntervalMs: 5_000,
  };
  const lockService = new RedisDistributedLockService(redis as never);
  return new SchedulerLeaderElectionService(config as never, lockService, redis as never);
}

/** P7-SCHED-01 — multi-replica lease + historical scheduler leader guard (disposable in-process dual boot). */
describe('Master Dashboard P7-PR6 historical scheduler leadership', () => {
  let redis: MemoryRedisLock;

  beforeEach(() => {
    redis = new MemoryRedisLock();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('P7-SCHED-01 — two replicas: single Redis lease holder (dual election boot)', async () => {
    const replicaA = buildElection(redis);
    const replicaB = buildElection(redis);
    await replicaA.onModuleInit();
    await replicaB.onModuleInit();
    expect(replicaA.isLeader()).toBe(true);
    expect(replicaB.isLeader()).toBe(false);
    await replicaA.onModuleDestroy();
    await replicaB.onModuleDestroy();
  });

  it('P7-SCHED-01 — concurrent historical_agg ticks → one processor invocation', async () => {
    const leaderElection = buildElection(redis);
    const followerElection = buildElection(redis);
    await leaderElection.onModuleInit();
    await followerElection.onModuleInit();

    const guardLeader = new SchedulerLeaderGuardService(leaderElection);
    const guardFollower = new SchedulerLeaderGuardService(followerElection);
    const processor = { runDailyJob: jest.fn().mockResolvedValue(undefined) };
    const leaderSvc = new MasterDashboardHistoricalAggregationSchedulerService(
      processor as never,
      guardLeader,
    );
    const followerSvc = new MasterDashboardHistoricalAggregationSchedulerService(
      processor as never,
      guardFollower,
    );

    await Promise.all([leaderSvc.runDailyAggregation(), followerSvc.runDailyAggregation()]);
    expect(processor.runDailyJob).toHaveBeenCalledTimes(1);

    await leaderElection.onModuleDestroy();
    await followerElection.onModuleDestroy();
  });

  it('P7-SCHED-01 — concurrent historical_backfill ticks → one backfill run', async () => {
    const leaderElection = buildElection(redis);
    const followerElection = buildElection(redis);
    await leaderElection.onModuleInit();
    await followerElection.onModuleInit();

    const guardLeader = new SchedulerLeaderGuardService(leaderElection);
    const guardFollower = new SchedulerLeaderGuardService(followerElection);
    const processor = {
      shouldRunBackfillJobs: jest.fn().mockReturnValue(true),
      runBoundedDailyBackfill: jest.fn().mockResolvedValue({ outcome: 'OK' }),
    };
    const leaderSvc = new MasterDashboardHistoricalBackfillSchedulerService(
      processor as never,
      guardLeader,
    );
    const followerSvc = new MasterDashboardHistoricalBackfillSchedulerService(
      processor as never,
      guardFollower,
    );

    await Promise.all([leaderSvc.runBackfill(), followerSvc.runBackfill()]);
    expect(processor.runBoundedDailyBackfill).toHaveBeenCalledTimes(1);

    await leaderElection.onModuleDestroy();
    await followerElection.onModuleDestroy();
  });

  it('P7-SCHED-01 — concurrent historical_retention ticks → one retention run', async () => {
    const leaderElection = buildElection(redis);
    const followerElection = buildElection(redis);
    await leaderElection.onModuleInit();
    await followerElection.onModuleInit();

    const guardLeader = new SchedulerLeaderGuardService(leaderElection);
    const guardFollower = new SchedulerLeaderGuardService(followerElection);
    const processor = { runScheduledRetention: jest.fn().mockResolvedValue(undefined) };
    const leaderSvc = new MasterDashboardHistoricalRetentionSchedulerService(
      processor as never,
      guardLeader,
    );
    const followerSvc = new MasterDashboardHistoricalRetentionSchedulerService(
      processor as never,
      guardFollower,
    );

    await Promise.all([leaderSvc.runRetention(), followerSvc.runRetention()]);
    expect(processor.runScheduledRetention).toHaveBeenCalledTimes(1);

    await leaderElection.onModuleDestroy();
    await followerElection.onModuleDestroy();
  });

});