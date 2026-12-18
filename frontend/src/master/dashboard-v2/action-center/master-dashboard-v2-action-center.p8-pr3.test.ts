/**
 * P8-PR3 — Action Center presentation from read-model v2 action_center slot.
 */
import { describe, expect, it, vi } from 'vitest';
import { translateKey } from '../../../i18n/LanguageContext';
import {
  formatActionCenterCount,
  navigateActionCenterDrilldown,
  translateActionCenterSummary,
} from './master-dashboard-v2-action-center-presentation';
import { masterDashboardV2ActionCenterPayloadFixture } from './master-dashboard-v2-action-center.fixture';

describe('master-dashboard-v2-action-center P8-PR3', () => {
  it('formats summary counts from envelope payload (P6-ACT-01 consumer)', () => {
    const payload = masterDashboardV2ActionCenterPayloadFixture();
    const t = (key: string) => translateKey('en', key as never).text;
    expect(formatActionCenterCount(payload.summary.totalCount, 'en', t)).toBe('2');
    expect(formatActionCenterCount(payload.summary.criticalCount, 'en', t)).toBe('1');
    expect(formatActionCenterCount(payload.summary.warningCount, 'en', t)).toBe('1');
  });

  it('translates organization summary reason codes', () => {
    const t = (key: string) => translateKey('en', key as never).text;
    expect(translateActionCenterSummary('PAST_DUE', t)).toBe(
      t('master.dashboard.v2.actionCenter.reason.pastDue'),
    );
  });

  it('drilldown invokes navigation with platform-ops params (P8-UX-01 regression)', () => {
    const onViewChange = vi.fn();
    const item = masterDashboardV2ActionCenterPayloadFixture().items[0]!;
    navigateActionCenterDrilldown(item, onViewChange);
    expect(onViewChange).toHaveBeenCalledWith('platform-ops');
  });
});