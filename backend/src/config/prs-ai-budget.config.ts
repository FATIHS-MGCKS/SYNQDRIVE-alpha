import { registerAs } from '@nestjs/config';

const EUR_MICROS_PER_EUR = 1_000_000n;

function parseBooleanEnv(value: string | undefined, defaultValue: boolean): boolean {
  if (value == null || value.trim() === '') return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return defaultValue;
}

function parseEurEnv(name: string, fallbackEur: number): bigint {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') {
    return BigInt(Math.round(fallbackEur * Number(EUR_MICROS_PER_EUR)));
  }
  const parsed = Number.parseFloat(raw.trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    return BigInt(Math.round(fallbackEur * Number(EUR_MICROS_PER_EUR)));
  }
  return BigInt(Math.round(parsed * Number(EUR_MICROS_PER_EUR)));
}

function parsePercentEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0 || n > 100) return fallback;
  return n;
}

/** PRS-OP-004 — dedicated PRS acquisition Mistral budget (ledger only; default fail-closed). */
export default registerAs('prsAiBudget', () => {
  const monthlyBudgetEurMicros = parseEurEnv('PRS_AI_MONTHLY_BUDGET_EUR', 30);
  const warningThresholdPercent = parsePercentEnv('PRS_AI_WARNING_THRESHOLD_PERCENT', 80);
  const admissionLimitPercent = parsePercentEnv('PRS_AI_ADMISSION_LIMIT_PERCENT', 100);
  const ledgerEnabled = parseBooleanEnv('PRS_AI_BUDGET_LEDGER_ENABLED', false);

  const warningThresholdEurMicros =
    (monthlyBudgetEurMicros * BigInt(warningThresholdPercent)) / 100n;
  const admissionLimitEurMicros =
    (monthlyBudgetEurMicros * BigInt(admissionLimitPercent)) / 100n;

  return {
    namespace: 'prs_acquisition',
    ledgerEnabled,
    monthlyBudgetEurMicros,
    warningThresholdPercent,
    warningThresholdEurMicros,
    admissionLimitPercent,
    admissionLimitEurMicros,
    redisLockTtlMs: 15_000,
  };
});