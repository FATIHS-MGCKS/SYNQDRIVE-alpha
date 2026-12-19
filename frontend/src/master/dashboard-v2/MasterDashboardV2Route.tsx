import { useCallback, useEffect, useMemo, useState } from 'react';
import { MasterDashboardView } from '../components/MasterDashboardView';
import type { MasterView } from '../navigation/master-nav.types';
import { MasterDashboardV2ActionCenterPanel } from './action-center/MasterDashboardV2ActionCenterPanel';
import { MasterDashboardV2BusinessPanel } from './business/MasterDashboardV2BusinessPanel';
import { MasterDashboardV2TechnicalPanel } from './technical/MasterDashboardV2TechnicalPanel';
import { MasterDashboardV2ExecutivePanel } from './executive/MasterDashboardV2ExecutivePanel';
import { MasterDashboardV2HubShell } from './MasterDashboardV2HubShell';
import { getVisibleMasterDashboardV2HubIds } from './master-dashboard-v2-ia-permissions';
import type { MasterDashboardV2HubId } from './master-dashboard-v2-ia.types';
import {
  resolveMasterDashboardV2Hub,
  syncMasterDashboardV2HubUrl,
} from './master-dashboard-v2-url';

export interface MasterDashboardV2RouteProps {
  onViewChange: (view: MasterView) => void;
}

export function MasterDashboardV2Route({ onViewChange }: MasterDashboardV2RouteProps) {
  const visibleHubIds = useMemo(() => getVisibleMasterDashboardV2HubIds(), []);
  const initialHub = useMemo(
    () => (typeof window !== 'undefined' ? resolveMasterDashboardV2Hub(window.location.search) : 'overview'),
    [],
  );
  const [hub, setHub] = useState<MasterDashboardV2HubId>(initialHub);

  const reconcileHub = useCallback(
    (search: string, replace = false) => {
      const next = resolveMasterDashboardV2Hub(search);
      setHub(next);
      const raw = new URLSearchParams(search).get('mdHub');
      if (raw !== next && (raw != null || next !== 'overview')) {
        syncMasterDashboardV2HubUrl(next, { replace });
      }
    },
    [],
  );

  useEffect(() => {
    reconcileHub(window.location.search, true);
  }, [reconcileHub, visibleHubIds]);

  useEffect(() => {
    const onPop = () => reconcileHub(window.location.search, false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [reconcileHub]);

  const onHubChange = useCallback((next: MasterDashboardV2HubId) => {
    setHub(next);
    syncMasterDashboardV2HubUrl(next);
  }, []);

  return (
    <MasterDashboardV2HubShell hub={hub} visibleHubIds={visibleHubIds} onHubChange={onHubChange}>
      {hub === 'overview' ? (
        <div
          data-testid="master-dashboard-v2-hub-panel-overview"
          role="tabpanel"
          id="master-dashboard-v2-hub-panel-overview"
          aria-labelledby="master-dashboard-v2-hub-tab-control-overview"
          className="min-w-0"
        >
          <MasterDashboardV2ExecutivePanel enabled />
          <MasterDashboardV2ActionCenterPanel enabled onViewChange={onViewChange} />
          <MasterDashboardView onViewChange={onViewChange} />
        </div>
      ) : null}
      {hub === 'business' ? <MasterDashboardV2BusinessPanel enabled /> : null}
      {hub === 'technical' ? <MasterDashboardV2TechnicalPanel enabled /> : null}
    </MasterDashboardV2HubShell>
  );
}