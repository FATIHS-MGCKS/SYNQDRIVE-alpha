/**
 * HM-P4-A pinned MQTT V2 schema fixtures (additive delta semantics).
 * @see architecture/high-mobility/evidence/HM_P4_P4A_SCOPE_2026-12-17.md
 */
export const HM_P4A_PINNED_FIXTURE_IDS = [
  'mercedes-diagnostics-battery-v2',
  'mercedes-vehicle-location-delta',
  'empty-data-partial-update',
  'unknown-signal-path-negative',
] as const;

export type HmP4aPinnedFixtureId = (typeof HM_P4A_PINNED_FIXTURE_IDS)[number];

export interface HmP4aPinnedMqttFixture {
  id: HmP4aPinnedFixtureId;
  description: string;
  payload: Record<string, unknown>;
  /** Partial expectations on normalized staging DTO */
  expect: {
    batteryVoltage: number | null;
    latitude: number | null;
    longitude: number | null;
    speedKmh: number | null;
    emptyRawData?: boolean;
  };
}

export const HM_P4A_PINNED_MQTT_FIXTURES: HmP4aPinnedMqttFixture[] = [
  {
    id: 'mercedes-diagnostics-battery-v2',
    description: 'MQTT V2 diagnostics battery_voltage sample (Mercedes-style delta)',
    payload: {
      version: 2,
      application_id: 'app-telemetry-1',
      message_id: 'hm-p4a-batt-1',
      vin: 'WVWZZZ1JZXW000001',
      data: {
        diagnostics: {
          battery_voltage: [
            {
              data: { value: 12.4, unit: 'volts' },
              timestamp: '2026-04-17T10:00:00.000Z',
            },
          ],
        },
      },
    },
    expect: { batteryVoltage: 12.4, latitude: null, longitude: null, speedKmh: null },
  },
  {
    id: 'mercedes-vehicle-location-delta',
    description: 'vehicle_location coordinates delta',
    payload: {
      version: 2,
      message_id: 'hm-p4a-loc-1',
      vin: 'WVWZZZ1JZXW000001',
      data: {
        vehicle_location: {
          coordinates: [
            {
              data: { latitude: 52.52, longitude: 13.405 },
              timestamp: '2026-04-17T10:01:00.000Z',
            },
          ],
        },
        vehicle_status: {
          speed: [{ data: { value: 48, unit: 'kilometers_per_hour' }, timestamp: '2026-04-17T10:01:00.000Z' }],
        },
      },
    },
    expect: { batteryVoltage: null, latitude: 52.52, longitude: 13.405, speedKmh: 48 },
  },
  {
    id: 'empty-data-partial-update',
    description: 'empty data object — partial update with no capability groups',
    payload: {
      version: 2,
      message_id: 'hm-p4a-empty-1',
      vin: 'WVWZZZ1JZXW000002',
      data: {},
    },
    expect: { batteryVoltage: null, latitude: null, longitude: null, speedKmh: null, emptyRawData: true },
  },
  {
    id: 'unknown-signal-path-negative',
    description: 'unsupported capability group — normalization must not throw',
    payload: {
      version: 2,
      message_id: 'hm-p4a-unknown-1',
      vin: 'WVWZZZ1JZXW000003',
      data: {
        experimental_capability_xyz: { foo: [{ data: { value: 1 } }] },
      },
    },
    expect: { batteryVoltage: null, latitude: null, longitude: null, speedKmh: null },
  },
];

export const HM_P4A_PINNED_NPM_SCRIPT = 'test:high-mobility:p4a-mapping-contract:unit' as const;