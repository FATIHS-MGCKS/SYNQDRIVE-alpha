describe('prospectGeocode config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.PRS_GEOCODE_WORKER_ENABLED;
    delete process.env.PRS_GEOCODE_CACHE_ENABLED;
    delete process.env.PRS_GEOCODE_CACHE_TTL_DAYS;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  async function loadConfig() {
    const mod = await import('./prospect-geocode.config');
    return (mod.default as unknown as () => {
      workerEnabled: boolean;
      cacheEnabled: boolean;
    })();
  }

  it('defaults worker and cache off when env unset', async () => {
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });

  it('enables worker only on explicit PRS_GEOCODE_WORKER_ENABLED=true', async () => {
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(true);
    expect(cfg.cacheEnabled).toBe(true);
  });
});