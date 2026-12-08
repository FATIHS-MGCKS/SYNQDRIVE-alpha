import { describe, expect, it } from 'vitest';
import {
  dashboardAttentionReasonKey,
  domainLevelTone,
  overallStatusTone,
  translateDashboardAttentionReason,
} from './dashboard.utils';

const t = (key: string, vars?: Record<string, string | number>) => {
  if (key === 'master.dashboard.attention.PAST_DUE') return 'Past due';
  if (key === 'master.dashboard.attention.RECONCILIATION_DRIFT') return 'Reconciliation drift';
  if (key === 'master.dashboard.attention.unsupported') return 'Needs attention';
  return vars ? `${key}:${JSON.stringify(vars)}` : key;
};

describe('master dashboard utils', () => {
  it('maps overall status tones', () => {
    expect(overallStatusTone('healthy')).toBe('success');
    expect(overallStatusTone('critical')).toBe('critical');
    expect(overallStatusTone('unknown')).toBe('neutral');
  });

  it('maps domain levels', () => {
    expect(domainLevelTone('ok')).toBe('success');
    expect(domainLevelTone('warning')).toBe('warning');
    expect(domainLevelTone('unknown')).toBe('neutral');
  });

  it('translates known dashboard attention reason codes', () => {
    expect(dashboardAttentionReasonKey('PAST_DUE')).toBe('master.dashboard.attention.PAST_DUE');
    expect(translateDashboardAttentionReason('PAST_DUE', t)).toBe('Past due');
    expect(translateDashboardAttentionReason('CUSTOM', t)).toBe('Needs attention');
  });
});