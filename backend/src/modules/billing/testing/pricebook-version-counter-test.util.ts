import type { PrismaClient } from '@prisma/client';

/** Test-only: align counter row with seeded versions (production uses migration backfill + authority). */
export async function syncPriceBookVersionCounterForTest(
  prisma: PrismaClient,
  priceBookId: string,
) {
  const agg = await prisma.billingPriceVersion.aggregate({
    where: { priceBookId },
    _max: { versionNumber: true },
  });
  const nextVersionNumber = (agg._max.versionNumber ?? 0) + 1;
  await prisma.billingPriceBookVersionCounter.upsert({
    where: { priceBookId },
    create: { priceBookId, nextVersionNumber },
    update: { nextVersionNumber },
  });
}