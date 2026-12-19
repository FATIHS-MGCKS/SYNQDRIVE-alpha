import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type {
  MasterDashboardV2BusinessSectionAvailability,
  MasterDashboardV2FinancialSectionPayload,
  MasterDashboardV2OrganizationsSectionPayload,
} from './master-dashboard-v2-business.types';

export interface UseMasterDashboardV2BusinessHubResult {
  financialAvailability: MasterDashboardV2BusinessSectionAvailability | 'MISSING';
  financialPayload: MasterDashboardV2FinancialSectionPayload | null;
  organizationsAvailability: MasterDashboardV2BusinessSectionAvailability | 'MISSING';
  organizationsPayload: MasterDashboardV2OrganizationsSectionPayload | null;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

function readBusinessSlots(envelope: MasterDashboardV2ReadModelEnvelope | null) {
  const financialSlot = envelope?.sections?.billing_snapshot;
  const orgSlot = envelope?.sections?.organizations;
  return {
    financialAvailability: financialSlot?.availability ?? ('MISSING' as const),
    financialPayload:
      financialSlot?.availability === 'READY' && financialSlot.payload
        ? (financialSlot.payload as MasterDashboardV2FinancialSectionPayload)
        : null,
    organizationsAvailability: orgSlot?.availability ?? ('MISSING' as const),
    organizationsPayload:
      orgSlot?.availability === 'READY' && orgSlot.payload
        ? (orgSlot.payload as MasterDashboardV2OrganizationsSectionPayload)
        : null,
  };
}

export function useMasterDashboardV2BusinessHub(enabled: boolean): UseMasterDashboardV2BusinessHubResult {
  const [financialAvailability, setFinancialAvailability] = useState<
    MasterDashboardV2BusinessSectionAvailability | 'MISSING'
  >('MISSING');
  const [financialPayload, setFinancialPayload] = useState<MasterDashboardV2FinancialSectionPayload | null>(null);
  const [organizationsAvailability, setOrganizationsAvailability] = useState<
    MasterDashboardV2BusinessSectionAvailability | 'MISSING'
  >('MISSING');
  const [organizationsPayload, setOrganizationsPayload] =
    useState<MasterDashboardV2OrganizationsSectionPayload | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(false);
    try {
      const envelope = await api.admin.dashboardReadModelV2Envelope();
      if (!envelope || typeof envelope !== 'object') {
        throw new Error('empty_v2_envelope');
      }
      const next = readBusinessSlots(envelope);
      setFinancialAvailability(next.financialAvailability);
      setFinancialPayload(next.financialPayload);
      setOrganizationsAvailability(next.organizationsAvailability);
      setOrganizationsPayload(next.organizationsPayload);
    } catch {
      setError(true);
      setFinancialAvailability('UNAVAILABLE');
      setOrganizationsAvailability('UNAVAILABLE');
      setFinancialPayload(null);
      setOrganizationsPayload(null);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void reload();
  }, [enabled, reload]);

  return {
    financialAvailability,
    financialPayload,
    organizationsAvailability,
    organizationsPayload,
    loading,
    error,
    reload,
  };
}