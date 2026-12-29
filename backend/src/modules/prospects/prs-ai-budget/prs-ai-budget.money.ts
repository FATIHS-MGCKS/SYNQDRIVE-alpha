export const EUR_MICROS_PER_EUR = 1_000_000n;

export function eurAmountToMicros(eur: number): bigint {
  if (!Number.isFinite(eur) || eur < 0) return 0n;
  return BigInt(Math.round(eur * Number(EUR_MICROS_PER_EUR)));
}

export function microsToDecimalString(micros: bigint): string {
  const negative = micros < 0n;
  const abs = negative ? -micros : micros;
  const whole = abs / EUR_MICROS_PER_EUR;
  const frac = abs % EUR_MICROS_PER_EUR;
  const fracStr = frac.toString().padStart(6, '0').replace(/0+$/, '') || '0';
  return `${negative ? '-' : ''}${whole.toString()}.${fracStr}`;
}

export function utcCalendarPeriod(now = new Date()): { year: number; month: number } {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}