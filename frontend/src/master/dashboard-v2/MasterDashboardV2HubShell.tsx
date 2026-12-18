import type { ReactNode } from 'react';
import { MasterPageTabs } from '../shell/MasterPageTabs';
import { useLanguage } from '../../i18n/LanguageContext';
import { MASTER_DASHBOARD_V2_HUB_BY_ID } from './master-dashboard-v2-ia.config';
import type { MasterDashboardV2HubId } from './master-dashboard-v2-ia.types';

export interface MasterDashboardV2HubShellProps {
  hub: MasterDashboardV2HubId;
  visibleHubIds: MasterDashboardV2HubId[];
  onHubChange: (hub: MasterDashboardV2HubId) => void;
  children: ReactNode;
}

export function MasterDashboardV2HubShell({
  hub,
  visibleHubIds,
  onHubChange,
  children,
}: MasterDashboardV2HubShellProps) {
  const { t } = useLanguage();
  const tabs = visibleHubIds.map((id) => ({
    id,
    label: t(MASTER_DASHBOARD_V2_HUB_BY_ID[id].labelKey as never),
  }));

  return (
    <div data-testid="master-dashboard-v2-hub-shell" className="flex min-w-0 flex-col gap-4">
      <MasterPageTabs
        tabs={tabs}
        activeId={hub}
        onChange={onHubChange}
        ariaLabel={t('master.dashboard.v2.hubNav.ariaLabel' as never)}
        level="primary"
        testIdPrefix="master-dashboard-v2-hub"
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}