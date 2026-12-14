import { QueueMonitoringService } from './queue-monitoring.service';
import { RuntimeStatusRegistry } from './runtime-status.registry';
import { QUEUE_NAMES } from '../../workers/queues/queue-names';
import {
  QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE,
  QUEUE_MONITORING_DELAYED_WARNING_ABOVE,
  QUEUE_MONITORING_WAITING_WARNING_ABOVE,
} from './queue-monitoring-thresholds';

describe('QueueMonitoringService', () => {
  afterEach(() => {
    RuntimeStatusRegistry.setWorkersEnabled(false);
  });

  function serviceWithQueues(
    getCounts: (queueName: string) => Promise<Record<string, number>>,
  ): QueueMonitoringService {
    const svc = new QueueMonitoringService({
      get: () => undefined,
    } as any);
    RuntimeStatusRegistry.setWorkersEnabled(true);
    (svc as any).queues = Object.values(QUEUE_NAMES).map((name) => ({
      name,
      getJobCounts: () => getCounts(name),
    }));
    return svc;
  }

  it('reports partial coverage and null counters when one expected queue fails', async () => {
    const failedQueue = Object.values(QUEUE_NAMES)[0];
    const svc = serviceWithQueues(async (queueName) => {
      if (queueName === failedQueue) throw new Error('redis unavailable');
      return {
        waiting: 0,
        active: 0,
        delayed: 51,
        failed: 0,
        completed: 1,
        paused: 0,
      };
    });

    const snapshot = await svc.getMonitoringSnapshot();
    expect(snapshot.availability).toBe('partial');
    expect(snapshot.reason).toBe('incomplete_expected_queue_coverage');
    expect(
      snapshot.queues.some(
        (queue) =>
          queue.observation === 'observed' && queue.status === 'critical',
      ),
    ).toBe(true);
    const unavailable = snapshot.queues.find(
      (queue) => queue.queue === failedQueue,
    );
    expect(unavailable).toMatchObject({
      observation: 'unavailable',
      waiting: null,
      failed: null,
    });
  });

  it('P6-QUE-02: applies canonical delayed/waiting thresholds to status', async () => {
    const svc = serviceWithQueues(async () => ({
      waiting: QUEUE_MONITORING_WAITING_WARNING_ABOVE + 1,
      active: 0,
      delayed: 0,
      failed: 0,
      completed: 0,
      paused: 0,
    }));
    let snapshot = await svc.getMonitoringSnapshot();
    expect(snapshot.queues.every((q) => q.status === 'warning')).toBe(true);

    const svcDelayed = serviceWithQueues(async () => ({
      waiting: 0,
      active: 0,
      delayed: QUEUE_MONITORING_DELAYED_WARNING_ABOVE + 1,
      failed: 0,
      completed: 0,
      paused: 0,
    }));
    snapshot = await svcDelayed.getMonitoringSnapshot();
    expect(snapshot.queues.every((q) => q.status === 'warning')).toBe(true);

    const svcCritical = serviceWithQueues(async () => ({
      waiting: 0,
      active: 0,
      delayed: QUEUE_MONITORING_DELAYED_CRITICAL_ABOVE + 1,
      failed: 0,
      completed: 0,
      paused: 0,
    }));
    snapshot = await svcCritical.getMonitoringSnapshot();
    expect(snapshot.queues.every((q) => q.status === 'critical')).toBe(true);
  });

  it('keeps retained failed history without making queue severity current', async () => {
    const svc = serviceWithQueues(async () => ({
      waiting: 0,
      active: 0,
      delayed: 0,
      failed: 999,
      completed: 1,
      paused: 0,
    }));

    const snapshot = await svc.getMonitoringSnapshot();
    expect(snapshot.availability).toBe('observed');
    expect(snapshot.queues.every((queue) => queue.failed === 999)).toBe(true);
    expect(snapshot.queues.every((queue) => queue.status === 'idle')).toBe(true);
  });
});
