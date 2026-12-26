import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES, type SupportedLocale } from './locales';
import { translateKey } from './LanguageContext';

const TENANT_BILLING_SHELL_KEYS = [
  'billing.saasOnlyHint',
  'tenantBilling.shell.title',
  'tenantBilling.shell.refresh',
  'tenantBilling.shell.noAccess.title',
  'tenantBilling.shell.noAccess.description',
  'tenantBilling.shell.orgMissingTitle',
] as const;

describe('tenant BillingTab shell localization (SUB-P2-PR-046)', () => {
  it.each(OFFICIAL_PRODUCT_LOCALE_CODES as SupportedLocale[])(
    'resolves shell keys from locale dictionary for %s',
    (locale) => {
      for (const key of TENANT_BILLING_SHELL_KEYS) {
        const { text, source } = translateKey(locale, key);
        expect(source, `${locale}:${key}`).toBe('locale');
        expect(text.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    },
  );
});