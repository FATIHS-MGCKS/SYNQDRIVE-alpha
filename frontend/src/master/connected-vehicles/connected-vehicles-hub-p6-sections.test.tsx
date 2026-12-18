// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { ConnectedVehiclesHub } from './ConnectedVehiclesHub';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn(), warning: vi.fn() },
}));

vi.mock('./useVehicleOffboard', () => ({
  useVehicleOffboard: () => ({
    execute: vi.fn(),
    state: { phase: 'idle' },
    clear: vi.fn(),
    abandonPending: vi.fn(),
    retryAfterMfa: vi.fn(),
    retryUncertain: vi.fn(),
    isSubmitting: false,
  }),
}));

vi.mock('./useConnectedVehiclesOperational', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./useConnectedVehiclesOperational')>();
  return {
    ...actual,
    useConnectedVehiclesList: () => ({
      query: { registryLifecycle: 'ACTIVE' },
      data: { data: [], meta: { total: 0, page: 1, limit: 25, totalPages: 0 } },
      loading: false,
      error: null,
      setQuery: vi.fn(),
      refresh: vi.fn(),
    }),
    useConnectedVehiclesOverview: () => ({
      overview: {
        counts: { registered: 0, unregistered: 0, withAttention: 0, dimoLinked: 0, registeredOffboarded: 0, registeredArchived: 0, registeredAll: 0 },
        freshness: {},
        attentionQueue: [],
        generatedAt: new Date().toISOString(),
        platformDimoDegraded: false,
        platformDimoMessage: null,
      },
      loading: false,
      error: null,
      refresh: vi.fn(),
    }),
  };
});

vi.mock('./vo5c-release-gates', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./vo5c-release-gates')>();
  return { ...actual, isMasterOffboardUiEnabled: () => false };
});

vi.mock('../../context/AppThemeContext', () => ({
  useAppTheme: () => ({
    isDarkMode: false,
    preference: 'light' as const,
    setThemePreference: vi.fn(),
    cycleThemePreference: vi.fn(),
  }),
}));

vi.mock('../../lib/api', () => ({
  api: {
    vehicles: { get: vi.fn(), operationalList: vi.fn(), operationalOverview: vi.fn() },
    dimo: { nonRegistered: vi.fn().mockResolvedValue([]) },
    highMobility: { getConsumerStatus: vi.fn().mockResolvedValue(null), listVehicles: vi.fn().mockResolvedValue({ health: [], fullTelemetry: [] }) },
  },
}));

vi.mock('../components/VehicleRegistrationModal', () => ({
  VehicleRegistrationModal: () => null,
}));

vi.mock('../components/HighMobilityDataView', () => ({
  HighMobilityDataView: () => createElement('div', { 'data-testid': 'hm-data-embedded-stub' }),
}));

vi.mock('../components/HighMobilityCompatibilityView', () => ({
  HighMobilityCompatibilityView: () => createElement('div', { 'data-testid': 'hm-compat-stub' }),
}));

function renderHub(search = '?view=vehicles&cvSection=overview') {
  window.history.replaceState(null, '', `/master${search}`);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      createElement(LanguageProvider, {
        children: createElement(ConnectedVehiclesHub, { organizations: [] }),
      }),
    );
  });
  return container;
}

describe('ConnectedVehiclesHub P6 sections', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders provider hub tabs and DIMO subview', async () => {
    const container = renderHub('?view=vehicles&cvSection=dimo');
    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="cv-dimo-subview"]')).toBeTruthy();
    });
    expect(container.textContent).toContain('DIMO');
  });

  it('renders Smartcar disabled subview', async () => {
    const container = renderHub('?view=vehicles&cvSection=smartcar');
    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="cv-smartcar-subview"]')).toBeTruthy();
    });
  });

  it('shows overview registration CTA only on overview', async () => {
    const container = renderHub('?view=vehicles&cvSection=overview');
    await vi.waitFor(() => {
      expect(container.querySelector('[data-testid="cv-overview-register-cta"]')).toBeTruthy();
    });
    expect(container.querySelector('[data-testid="cv-add-vehicle-menu"]')).toBeTruthy();
  });
});