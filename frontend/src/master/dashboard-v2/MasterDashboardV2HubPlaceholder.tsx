import { EmptyState } from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import type { MasterDashboardV2HubId } from './master-dashboard-v2-ia.types';

type PlaceholderHub = Extract<MasterDashboardV2HubId, 'business' | 'technical'>;

const TITLE_KEY: Record<PlaceholderHub, string> = {
  business: 'master.dashboard.v2.placeholder.business.title',
  technical: 'master.dashboard.v2.placeholder.technical.title',
};

const DESCRIPTION_KEY: Record<PlaceholderHub, string> = {
  business: 'master.dashboard.v2.placeholder.business.description',
  technical: 'master.dashboard.v2.placeholder.technical.description',
};

export function MasterDashboardV2HubPlaceholder({ hubId }: { hubId: PlaceholderHub }) {
  const { t } = useLanguage();
  return (
    <div
      data-testid={`master-dashboard-v2-hub-panel-${hubId}`}
      role="tabpanel"
      id={`master-dashboard-v2-hub-panel-${hubId}`}
      aria-labelledby={`master-dashboard-v2-hub-tab-control-${hubId}`}
      className="min-w-0"
    >
      <EmptyState
        title={t(TITLE_KEY[hubId] as never)}
        description={t(DESCRIPTION_KEY[hubId] as never)}
      />
    </div>
  );
}