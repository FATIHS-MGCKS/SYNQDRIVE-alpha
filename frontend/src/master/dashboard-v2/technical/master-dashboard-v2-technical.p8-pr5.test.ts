import { describe, expect, it } from 'vitest';
import { translateKey } from '../../../i18n/LanguageContext';
import {
  technicalHealthStateLabel,
  technicalHealthStateTone,
  technicalSignalLabelKey,
} from './master-dashboard-v2-technical-presentation';

describe('master-dashboard-v2-technical P8-PR5', () => {
  it('maps degraded queue signal to warning tone', () => {
    expect(technicalHealthStateTone('DEGRADED')).toBe('warning');
    const t = (key: string) => translateKey('en', key as never).text;
    expect(technicalHealthStateLabel('HEALTHY', t)).toBe('Healthy');
  });

  it('exposes stable signal label keys for connectivity rows', () => {
    expect(technicalSignalLabelKey('dimo_polling')).toBe('master.dashboard.v2.technical.signal.dimo_polling');
  });
});