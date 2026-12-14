import {
  aggregateQueueAttentionFromRows,
  mapQueueRowToProcessingPresentation,
} from './master-dashboard-processing-section.mapper';

describe('master-dashboard-processing-section.mapper', () => {
  it('maps queue row fields without altering severity', () => {
    const mapped = mapQueueRowToProcessingPresentation({
      queue: 'dimo-snapshot',
      waiting: 5,
      active: 1,
      delayed: 11,
      failed: 2,
      completed: 10,
      paused: 0,
      status: 'warning',
      observation: 'observed',
    });
    expect(mapped).toMatchObject({ queue: 'dimo-snapshot', status: 'warning', delayed: 11 });
  });

  it('aggregateQueueAttention escalates from observed rows only', () => {
    const rows = [
      mapQueueRowToProcessingPresentation({
        queue: 'a',
        waiting: 0,
        active: 0,
        delayed: 0,
        failed: 0,
        completed: 0,
        paused: 0,
        status: 'healthy',
        observation: 'observed',
      }),
      mapQueueRowToProcessingPresentation({
        queue: 'b',
        waiting: null,
        active: null,
        delayed: null,
        failed: null,
        completed: null,
        paused: null,
        status: 'unavailable',
        observation: 'unavailable',
      }),
    ];
    expect(aggregateQueueAttentionFromRows(rows, 'observed')).toBe('none');
    rows[0] = { ...rows[0], status: 'warning' };
    expect(aggregateQueueAttentionFromRows(rows, 'observed')).toBe('warning');
    expect(aggregateQueueAttentionFromRows(rows, 'workers_not_enabled')).toBe('unknown');
  });
});