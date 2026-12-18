import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import type {
  MasterDashboardV2ExecutiveSectionPayload,
  MasterDashboardV2ReadModelEnvelope,
  MasterDashboardV2SectionAvailability,
} from './master-dashboard-v2-executive.types';

export interface UseMasterDashboardV2ExecutiveResult {
  availability: MasterDashboardV2SectionAvailability | 'MISSING';
  payload: MasterDashboardV2ExecutiveSectionPayload | null;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

function readExecutiveSlot(envelope: MasterDashboardV2ReadModelEnvelope | null) {
  const slot = envelope?.sections?.executive;
  if (!slot) {
    return { availability: 'MISSING' as const, payload: null };
  }
  const payload =
    slot.availability === 'READY' && slot.payload
      ? (slot.payload as MasterDashboardV2ExecutiveSectionPayload)
      : null;
  return { availability: slot.availability, payload };
}

export function useMasterDashboardV2Executive(enabled: boolean): UseMasterDashboardV2ExecutiveResult {
  const [availability, setAvailability] = useState<MasterDashboardV2SectionAvailability | 'MISSING'>(
    'MISSING',
  );
  const [payload, setPayload] = useState<MasterDashboardV2ExecutiveSectionPayload | null>(null);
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
      const next = readExecutiveSlot(envelope);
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