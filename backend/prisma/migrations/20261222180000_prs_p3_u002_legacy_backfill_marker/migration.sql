-- PRS-U-P3-002 (M2): idempotent legacy → canonical backfill marker + lookup index.
ALTER TABLE "prospects" ADD COLUMN "legacy_canonical_backfilled_at" TIMESTAMP(3);

CREATE INDEX "prospects_legacy_canonical_backfilled_at_idx" ON "prospects"("legacy_canonical_backfilled_at");