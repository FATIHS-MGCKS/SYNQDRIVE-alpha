import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type {
  MasterDashboardV2TechnicalSectionAvailability,
  MasterDashboardV2TechnicalSectionPayload,
} from './master-dashboard-v2-technical.types';

export interface UseMasterDashboardV2TechnicalHubResult {
  availability: MasterDashboardV2TechnicalSectionAvailability | 'MISSING';
  payload: MasterDashboardV2TechnicalSectionPayload | null;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

function readTechnicalSlot(envelope: MasterDashboardV2ReadModelEnvelope | null) {
  const slot = envelope?.sections?.technical;
  return {
    availability: slot?.availability ?? ('MISSING' as const),
    payload:
      slot?.availability === 'READY' && slot.payload
        ? (slot.payload as MasterDashboardV2TechnicalSectionPayload)
        : null,
  };
}

export function useMasterDashboardV2TechnicalHub(enabled: boolean): UseMasterDashboardV2TechnicalHubResult {
  const [availability, setAvailability] = useState<MasterDashboardV2TechnicalSectionAvailability | 'MISSING'>('MISSING');
  const [payload, setPayload] = useState<MasterDashboardV2TechnicalSectionPayload | null>(null);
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
      const next = readTechnicalSlot(envelope);
      setAvailability(next.availability);
      setPayload(next.payload);
    } catch {
      setError(true);
      setAvailability('UNAVAILABLE');
      setPayload(null);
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

  return { availability, payload, loading, error, reload };
}