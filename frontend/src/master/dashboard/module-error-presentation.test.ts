import { describe, expect, it } from 'vitest';
import { resolveModuleErrorI18nKey } from './module-error-presentation';

describe('module-error-presentation (P2B.4)', () => {
  it('SEC13 — maps legacy timeout marker to localized i18n key', () => {
    expect(resolveModuleErrorI18nKey('timeout')).toBe('master.dashboard.error.module.dependency_timeout');
  });

  it('SEC08 — unknown raw marker maps to internal_unavailable i18n key', () => {
    expect(resolveModuleErrorI18nKey('postgresql://leak')).toBe(
      'master.dashboard.error.module.internal_unavailable',
    );
  });
});