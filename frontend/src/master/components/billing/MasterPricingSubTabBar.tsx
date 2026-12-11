import {
  chromeTabBarClass,
  chromeTabTriggerClass,
  CHROME_TAB_BAR_SCROLL_CLASS,
} from '../../../components/patterns/chrome-tab-bar';
import { useLanguage } from '../../../i18n/LanguageContext';
import type { TranslationKey } from '../../../i18n/translations/en';
import type { MasterBillingPricingTab } from './master-billing-navigation';
import { MASTER_BILLING_PRICING_TABS } from './master-billing-navigation';

const PRICING_TAB_LABEL_KEYS: Record<MasterBillingPricingTab, TranslationKey> = {
  products: 'master.billing.pricing.tabs.products',
  versions: 'master.billing.pricing.tabs.versions',
  tiers: 'master.billing.pricing.tabs.tiers',
  simulation: 'master.billing.pricing.tabs.simulation',
  stripe: 'master.billing.pricing.tabs.catalogSync',
};

interface MasterPricingSubTabBarProps {
  activeTab: MasterBillingPricingTab;
  onTabChange: (tab: MasterBillingPricingTab) => void;
}

export function MasterPricingSubTabBar({ activeTab, onTabChange }: MasterPricingSubTabBarProps) {
  const { t } = useLanguage();
  return (
    <div
      className={chromeTabBarClass('p-1')}
      role="tablist"
      aria-label={t('master.billing.pricing.subTabBar.ariaLabel')}
      data-testid="master-pricing-subtab-bar"
    >
      <div className={CHROME_TAB_BAR_SCROLL_CLASS}>
        {MASTER_BILLING_PRICING_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`master-pricing-tab-${tab.id}`}
              onClick={() => onTabChange(tab.id)}
              className={chromeTabTriggerClass(isActive, 'max-sm:px-3')}
            >
              <span className="truncate">{t(PRICING_TAB_LABEL_KEYS[tab.id])}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
