/**
 * HM-P5 — HM-primary connectivity runtime scenario matrix (assembler unit).
 */
import {
  assembleVehicleConnectivityRuntimeBundle,
  type ConnectivityRuntimeVehicleRow,
} from '../vehicles/connectivity/vehicle-connectivity-runtime-batch.assembler';
import { ProviderLinkState } from '../vehicles/connectivity/domain/connectivity-domain.types';
import type { HmConnectivityContext } from '../vehicles/connectivity/hm-connectivity-context.types';
import { shouldUseHmConnectivityRuntime } from '../vehicles/connectivity/hm-connectivity-runtime.assembler';

const NOW = new Date('2026-12-18T12:00:00.000Z').getTime();

function minutesAgo(m: number): Date {
  return new Date(NOW - m * 60_000);
}

function hoursAgo(h: number): Date {
  return new Date(NOW - h * 3_600_000);
}

function hmRow(
  overrides: Partial<ConnectivityRuntimeVehicleRow> = {},
  hm?: Partial<HmConnectivityContext> | null,
): ConnectivityRuntimeVehicleRow {
  const hmConnectivity: HmConnectivityContext | null =
    hm === null
      ? null
      : {
          hmVehicleId: 'hm-v-1',
          clearanceStatus: 'APPROVED',
          eligibilityStatus: 'ELIGIBLE',
          registrationState: 'REGISTERED',
          lastEventAt: minutesAgo(3),
          lastReceivedAt: minutesAgo(2),
          latitude: 52.5,
          longitude: 13.4,
          speedKmh: 0,
          odometerKm: 12_000,
          fuelLevelPercent: 55,
          ...hm,
        };

  return {
    id: 'veh-hm-1',
    organizationId: 'org-hm-1',
    vin: 'WBAHMTEST0000001',
    hardwareType: null,
    fuelType: 'GASOLINE',
    dimoVehicleId: null,
    dimoVehicle: null,
    latestState: null,
    hmConnectivity,
    dataSourceLinks: [
      {
        id: 'link-hm-1',
        sourceType: 'HIGH_MOBILITY',
        sourceSubtype: 'HM_FULL_TELEMETRY',
        isActive: true,
        provider: 'HIGH_MOBILITY',
      },
    ],
    providerConsents: [
      {
        organizationId: 'org-hm-1',
        provider: 'HIGH_MOBILITY',
        status: 'ACTIVE',
        grantedAt: new Date('2026-01-01'),
        expiresAt: null,
        revokedAt: null,
      },
    ],
    deviceConnectionEpisodes: [],
    ...overrides,
  };
}

describe('HM-P5 connectivity runtime (unit)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(NOW));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('P5-UNIT-01 selects HM path when active HM link and no DIMO link', () => {
    expect(shouldUseHmConnectivityRuntime(hmRow())).toBe(true);
  });

  it('P5-UNIT-02 DIMO link wins over HM context (parity guard)', () => {
    const row = hmRow({
      dimoVehicleId: 'dimo-1',
      dimoVehicle: { connectionStatus: 'CONNECTED', tokenId: 1, lastSignal: minutesAgo(1) },
      dataSourceLinks: [
        {
          id: 'link-dimo',
          sourceType: 'DIMO',
          sourceSubtype: null,
          isActive: true,
          provider: 'DIMO',
          dimoVehicleId: 'dimo-1',
        },
        {
          id: 'link-hm-1',
          sourceType: 'HIGH_MOBILITY',
          sourceSubtype: null,
          isActive: true,
          provider: 'HIGH_MOBILITY',
        },
      ],
    });
    expect(shouldUseHmConnectivityRuntime(row)).toBe(false);
  });

  it('P5-UNIT-03 pending clearance yields reauth, not fabricated online telemetry', () => {
    const { runtime } = assembleVehicleConnectivityRuntimeBundle(
      hmRow(
        {},
        {
          clearanceStatus: 'CLEARANCE_PENDING',
          lastEventAt: null,
          lastReceivedAt: null,
        },
      ),
      null,
    );
    expect(runtime.providerLinkState).toBe(ProviderLinkState.REAUTH_REQUIRED);
    expect(runtime.telemetryState).toBe('no_signal');
    expect(runtime.evidence.openUnpluggedEpisode).toBe(false);
    expect(runtime.activeEpisodeId).toBeNull();
    expect(runtime.physicalDeviceState).not.toBe('PLUGGED_INFERRED');
  });

  it('P5-UNIT-04 approved clearance + fresh HM telemetry → live freshness', () => {
    const { runtime, providerLink } = assembleVehicleConnectivityRuntimeBundle(hmRow(), null);
    expect(providerLink.state).toBe(ProviderLinkState.ACTIVE);
    expect(runtime.telemetryState).toBe('live');
    expect(runtime.lastProviderObservedAt).not.toBeNull();
    expect(runtime.evidence.deviceBindingRef).toBe('link-hm-1');
  });

  it('P5-UNIT-05 revoked HM consent → REVOKED link state', () => {
    const row = hmRow({
      providerConsents: [
        {
          organizationId: 'org-hm-1',
          provider: 'HIGH_MOBILITY',
          status: 'REVOKED',
          grantedAt: new Date('2026-01-01'),
          expiresAt: null,
          revokedAt: minutesAgo(10),
        },
      ],
    });
    const { runtime } = assembleVehicleConnectivityRuntimeBundle(row, null);
    expect(runtime.providerLinkState).toBe(ProviderLinkState.REVOKED);
  });

  it('P5-UNIT-06 stale HM telemetry buckets to delayed/offline (no DIMO standby fabrication)', () => {
    const stale = assembleVehicleConnectivityRuntimeBundle(
      hmRow(
        {},
        {
          lastEventAt: hoursAgo(2),
          lastReceivedAt: hoursAgo(2),
        },
      ),
      null,
    ).runtime;
    expect(['standby', 'signal_delayed', 'offline']).toContain(stale.telemetryState);

    const ancient = assembleVehicleConnectivityRuntimeBundle(
      hmRow(
        {},
        {
          lastEventAt: hoursAgo(50),
          lastReceivedAt: hoursAgo(50),
        },
      ),
      null,
    ).runtime;
    expect(ancient.telemetryState).toBe('offline');
  });

  it('P5-UNIT-07 inactive HM link without telemetry → no active link semantics', () => {
    const row = hmRow(
      {
        dataSourceLinks: [
          {
            id: 'link-hm-old',
            sourceType: 'HIGH_MOBILITY',
            sourceSubtype: null,
            isActive: false,
            provider: 'HIGH_MOBILITY',
          },
        ],
      },
      { lastEventAt: null, lastReceivedAt: null },
    );
    const { runtime } = assembleVehicleConnectivityRuntimeBundle(row, null);
    expect(runtime.providerLinkState).toBe(ProviderLinkState.NO_LINK);
    expect(runtime.telemetryState).toBe('no_signal');
  });
});