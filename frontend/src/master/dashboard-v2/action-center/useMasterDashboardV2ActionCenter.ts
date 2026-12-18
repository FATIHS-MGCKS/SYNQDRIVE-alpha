import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import type { MasterDashboardV2ReadModelEnvelope } from '../executive/master-dashboard-v2-executive.types';
import type {
  MasterDashboardV2ActionCenterSectionPayload,
  MasterDashboardV2ActionCenterSectionAvailability,
} from './master-dashboard-v2-action-center.types';

export interface UseMasterDashboardV2ActionCenterResult {
  availability: MasterDashboardV2ActionCenterSectionAvailability | 'MISSING';
  payload: MasterDashboardV2ActionCenterSectionPayload | null;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

function readActionCenterSlot(envelope: MasterDashboardV2ReadModelEnvelope | null) {
  const slot = envelope?.sections?.action_center;
  if (!slot) {
    return { availability: 'MISSING' as const, payload: null };
  }
  const payload =
    slot.availability === 'READY' && slot.payload
      ? (slot.payload as MasterDashboardV2ActionCenterSectionPayload)
      : null;
  return { availability: slot.availability, payload };
}

export function useMasterDashboardV2ActionCenter(enabled: boolean): UseMasterDashboardV2ActionCenterResult {
  const [availability, setAvailability] = useState<
    MasterDashboardV2ActionCenterSectionAvailability | 'MISSING'
  >('MISSING');
  const [payload, setPayload] = useState<MasterDashboardV2ActionCenterSectionPayload | null>(null);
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
      const next = readActionCenterSlot(envelope);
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