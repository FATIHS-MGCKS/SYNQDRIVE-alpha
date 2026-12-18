/**
 * P8-FEUX-01 / P8-UX-01 — executive KPI presentation from read-model v2 envelope.
 */
import { describe, expect, it } from 'vitest';
import { translateKey } from '../../../i18n/LanguageContext';
import {
  formatExecutiveActiveOrganizationsValue,
  formatExecutiveAttentionCount,
  translateExecutiveAttentionReason,
} from './master-dashboard-v2-executive-presentation';
import { masterDashboardV2ExecutivePayloadFixture } from './master-dashboard-v2-executive.fixture';

describe('master-dashboard-v2-executive P8-PR2', () => {
  it('formats active organizations and attention count from envelope KPIs (P8-UX-01)', () => {
    const payload = masterDashboardV2ExecutivePayloadFixture();
    const t = (key: string) => translateKey('en', key as never).text;
    expect(
      formatExecutiveActiveOrganizationsValue(payload.kpis.activeOrganizations, 'en', t),
    ).toBe('42');
    expect(
      formatExecutiveAttentionCount(payload.kpis.orgsNeedingAttention, 'en', t),
    ).toBe('2');
  });

  it('fail-closes unknown active organization counts (P4-KPI-01 consumer)', () => {
    const t = (key: string) => translateKey('en', key as never).text;
    expect(
      formatExecutiveActiveOrganizationsValue(
        { value: null, unknownCount: true },
        'en',
        t,
      ),
    ).toBe(t('master.dashboard.v2.executive.metric.unavailable'));
  });

  it('translates canonical attention reason codes (P8-UX-02 parity)', () => {
    const t = (key: string) => translateKey('en', key as never).text;
    expect(translateExecutiveAttentionReason('PAST_DUE', t)).toBe(
      t('master.dashboard.v2.executive.attention.reason.pastDue'),
    );
    expect(translateExecutiveAttentionReason('RECONCILIATION_DRIFT', t)).toBe(
      t('master.dashboard.v2.executive.attention.reason.reconciliationDrift'),
    );
  });

});