import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from '../../lib/api';
import type { MasterNavBadgeType } from './master-nav.types';
import {
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  subscribeOperationalDashboard,
  OPERATIONAL_REFRESH_MS,
} from '../dashboard/operational-cache';
import { isMasterAdmin } from '../../lib/auth';
import { operationalToNavBadgeState } from '../dashboard/useMasterDashboardOperational';

export interface MasterNavBadgeState {
  platformHealthy: boolean;
  platformCritical: boolean;
  platformUnknown: boolean;
  openSupportTickets: number;
  vehicleAttention: number;
  hmIntegrationAttention: boolean;
  billingAnomaly: boolean;
  mfaRequired: boolean;
  securityAttention: number;
  integrationAttention: number;
}

export type MasterNavBadges = Partial<Record<MasterNavBadgeType, string | number | boolean>>;

function deriveBadges(state: MasterNavBadgeState): MasterNavBadges {
  const badges: MasterNavBadges = {};

  if (state.platformUnknown && !state.platformCritical) {
    badges['platform-unknown'] = true;
  } else if (state.platformCritical) {
    badges['platform-critical'] = true;
  } else if (!state.platformHealthy && !state.platformUnknown) {
    badges['platform-critical'] = true;
  }
  if (state.openSupportTickets > 0) {
    badges['support-count'] = state.openSupportTickets > 9 ? '9+' : state.openSupportTickets;
  }
  if (state.integrationAttention > 0) {
    badges['integration-attention'] = state.integrationAttention > 9 ? '9+' : state.integrationAttention;
  }
  if (state.vehicleAttention > 0) {
    badges['connectivity-warning'] = state.vehicleAttention > 9 ? '9+' : state.vehicleAttention;
  }
  if (state.hmIntegrationAttention) {
    badges['integration-outage'] = true;
  }
  if (state.billingAnomaly) {
    badges['billing-anomaly'] = true;
  }
  if (state.mfaRequired) {
    badges['mfa-required'] = true;
  }
  if (state.securityAttention > 0) {
    badges['security-attention'] = state.securityAttention > 9 ? '9+' : state.securityAttention;
  }

  return badges;
}

export function useMasterNavBadges(): MasterNavBadges {
  const operationalSnapshot = useSyncExternalStore(
    subscribeOperationalDashboard,
    getOperationalDashboardSnapshot,
    getOperationalDashboardSnapshot,
  );

  const [badgeState, setBadgeState] = useState<MasterNavBadgeState>({
    platformHealthy: false,
    platformCritical: false,
    platformUnknown: true,
    openSupportTickets: 0,
    vehicleAttention: 0,
    hmIntegrationAttention: false,
    billingAnomaly: false,
    mfaRequired: false,
    integrationAttention: 0,
    securityAttention: 0,
  });

  useEffect(() => {
    let mounted = true;

    const applyOperationalSnapshot = () => {
      if (!mounted) return;
      const snap = getOperationalDashboardSnapshot();
      if (!snap.data) {
        setBadgeState((prev) => ({
          ...prev,
          platformHealthy: false,
          platformCritical: false,
          platformUnknown: true,
          openSupportTickets: 0,
          billingAnomaly: false,
        }));
        return;
      }
      const ops = operationalToNavBadgeState(snap.data, snap.projection);
      setBadgeState((prev) => ({
        ...prev,
        platformHealthy: ops.platformHealthy,
        platformCritical: ops.platformCritical,
        platformUnknown: ops.platformUnknown,
        openSupportTickets: ops.openSupportTickets,
        billingAnomaly: ops.billingAnomaly,
      }));
    };

    const load = async (scheduledPoll = false) => {
      try {
        const operationalIntent =
          scheduledPoll || getOperationalDashboardSnapshot().data ? 'background' : 'initial';
        const operationalPromise = isMasterAdmin()
          ? fetchOperationalDashboard(false, operationalIntent).catch(() => null)
          : Promise.resolve(null);
        const [operational, mfaStatus, securityAttention, integrationAttention, vehiclesOverview, integrationsDirectory] =
          await Promise.all([
            operationalPromise,
            api.account.mfa.status().catch(() => null),
            api.admin.securityAccess.attentionSummary().catch(() => null),
            api.admin.platformIntegrations.attentionSummary().catch(() => null),
            api.vehicles.operationalOverview().catch(() => null),
            api.admin.platformIntegrations.directory().catch(() => null),
          ]);

        if (!mounted) return;

        applyOperationalSnapshot();
        const snap = getOperationalDashboardSnapshot();
        const opsState = operationalToNavBadgeState(snap.data, snap.projection);
        const hmEntry = integrationsDirectory?.entries?.find(
          (e: { id: string }) => e.id === 'high-mobility',
        );

        setBadgeState({
          platformHealthy: snap.data ? opsState.platformHealthy : false,
          platformCritical: snap.data ? opsState.platformCritical : false,
          platformUnknown: snap.data ? opsState.platformUnknown : true,
          openSupportTickets: snap.data ? opsState.openSupportTickets : 0,
          billingAnomaly: snap.data ? opsState.billingAnomaly : false,
          vehicleAttention: vehiclesOverview?.counts?.withAttention ?? 0,
          hmIntegrationAttention: Boolean(
            hmEntry &&
              (hmEntry.attentionCodes.length > 0 ||
                hmEntry.runtimeHealth === 'degraded' ||
                hmEntry.runtimeHealth === 'error'),
          ),
          mfaRequired: Boolean(mfaStatus?.enrollmentRequired && !mfaStatus?.enrolled),
          securityAttention: securityAttention?.total ?? 0,
          integrationAttention: integrationAttention?.total ?? 0,
        });
        void operational;
      } catch {
        if (mounted) {
          setBadgeState((prev) => ({
            ...prev,
            platformHealthy: false,
            platformCritical: false,
            platformUnknown: true,
          }));
        }
      }
    };

    void load();
    const unsub = subscribeOperationalDashboard(() => {
      applyOperationalSnapshot();
    });
    const interval = setInterval(() => void load(true), OPERATIONAL_REFRESH_MS);
    return () => {
      mounted = false;
      unsub();
      clearInterval(interval);
    };
  }, []);

  return deriveBadges(badgeState);
}

export function useMasterPlatformStatusLabel(
  badges: MasterNavBadges,
): 'operational' | 'degraded' | 'unknown' {
  if (badges['platform-unknown']) return 'unknown';
  return badges['platform-critical'] ? 'degraded' : 'operational';
}