describe('prsAiBudget config', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
    jest.resetModules();
  });

  it('defaults ledger disabled (fail-closed)', async () => {
    delete process.env.PRS_AI_BUDGET_LEDGER_ENABLED;
    const { default: register } = await import('./prs-ai-budget.config');
    const cfg = register();
    expect(cfg.ledgerEnabled).toBe(false);
    expect(cfg.monthlyBudgetEurMicros).toBe(30_000_000n);
    expect(cfg.warningThresholdEurMicros).toBe(24_000_000n);
  });

  it('parses monthly EUR from env', async () => {
    process.env.PRS_AI_MONTHLY_BUDGET_EUR = '12.5';
    const { default: register } = await import('./prs-ai-budget.config');
    const cfg = register();
    expect(cfg.monthlyBudgetEurMicros).toBe(12_500_000n);
  });
});