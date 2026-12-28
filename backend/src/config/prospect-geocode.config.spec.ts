describe('prospectGeocode config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.PRS_GEOCODE_WORKER_ENABLED;
    delete process.env.PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED;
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
      storageCompatibleAuthorized: boolean;
      pipelineEnabled: boolean;
      cacheEnabled: boolean;
    })();
  }

  it('defaults worker, storage auth, pipeline and cache off when env unset', async () => {
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(false);
    expect(cfg.storageCompatibleAuthorized).toBe(false);
    expect(cfg.pipelineEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });

  it('keeps pipeline off when only PRS_GEOCODE_WORKER_ENABLED=true', async () => {
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(true);
    expect(cfg.storageCompatibleAuthorized).toBe(false);
    expect(cfg.pipelineEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });

  it('enables pipeline and cache only when both authorization flags are true', async () => {
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    process.env.PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED = 'true';
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(true);
    expect(cfg.storageCompatibleAuthorized).toBe(true);
    expect(cfg.pipelineEnabled).toBe(true);
    expect(cfg.cacheEnabled).toBe(true);
  });
});