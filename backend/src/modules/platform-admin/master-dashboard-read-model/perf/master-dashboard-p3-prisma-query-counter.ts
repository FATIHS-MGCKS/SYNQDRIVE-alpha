/**
 * Test-only helper: count Prisma client query events (disposable PostgreSQL CI measurement).
 */
export function createPrismaQueryCounter(client: { $on: (event: 'query', handler: () => void) => void }) {
  let count = 0;
  client.$on('query', () => {
    count += 1;
  });
  return {
    getCount: () => count,
    reset: () => {
      count = 0;
    },
  };
}

/** Approximate SQL round-trips when dashboard uses a mocked Prisma surface (jest call counts). */
export function countMockPrismaRoundTrips(
  prismaDashboard: Record<string, Record<string, { mock?: { calls: unknown[] } }>>,
): number {
  let total = 0;
  for (const model of Object.values(prismaDashboard)) {
    for (const method of Object.values(model)) {
      total += method.mock?.calls.length ?? 0;
    }
  }
  return total;
}