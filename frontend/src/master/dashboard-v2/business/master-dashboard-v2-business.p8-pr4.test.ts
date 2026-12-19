import { describe, expect, it } from 'vitest';
import { translateKey } from '../../../i18n/LanguageContext';
import { formatBusinessOrgCount, formatFinancialMoneyKpi } from './master-dashboard-v2-business-presentation';
import {
  masterDashboardV2FinancialPayloadFixture,
  masterDashboardV2OrganizationsPayloadFixture,
} from './master-dashboard-v2-business.fixture';

describe('master-dashboard-v2-business P8-PR4', () => {
  it('formats financial MRR from billing_snapshot payload (P5-FIN consumer)', () => {
    const financial = masterDashboardV2FinancialPayloadFixture();
    const t = (key: string) => translateKey('en', key as never).text;
    const formatted = formatFinancialMoneyKpi(financial.contractedMrr, 'en', t);
    expect(formatted).toMatch(/12[,.]?500/);
  });

  it('formats organization lifecycle counts', () => {
    const orgs = masterDashboardV2OrganizationsPayloadFixture();
    const t = (key: string) => translateKey('en', key as never).text;
    expect(formatBusinessOrgCount(orgs.lifecycle.active, 'en', t)).toBe('98');
  });
});