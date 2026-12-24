-- PRS-U-P3-004-F2: prospect soft-archive columns (additive only).

ALTER TABLE "prospects" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);
ALTER TABLE "prospects" ADD COLUMN IF NOT EXISTS "archived_by_user_id" TEXT;

CREATE INDEX IF NOT EXISTS "prospects_archived_at_idx" ON "prospects"("archived_at");

ALTER TABLE "prospects" ADD CONSTRAINT "prospects_archived_by_user_id_fkey" FOREIGN KEY ("archived_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;