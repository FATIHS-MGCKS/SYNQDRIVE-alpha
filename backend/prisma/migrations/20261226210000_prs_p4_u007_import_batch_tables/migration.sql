-- PRS-U-P4-007 — durable import batches + row outcomes

CREATE TYPE "ProspectImportBatchStatus" AS ENUM ('PROCESSING', 'COMMITTED', 'FAILED');

CREATE TABLE "prospect_import_batches" (
    "id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "status" "ProspectImportBatchStatus" NOT NULL DEFAULT 'PROCESSING',
    "preview_id" TEXT NOT NULL,
    "revision_token" TEXT NOT NULL,
    "contract_version" TEXT NOT NULL,
    "content_sha256" TEXT,
    "external_research_namespace" TEXT,
    "admitted_count" INTEGER NOT NULL DEFAULT 0,
    "skipped_count" INTEGER NOT NULL DEFAULT 0,
    "error_count" INTEGER NOT NULL DEFAULT 0,
    "total_row_count" INTEGER NOT NULL DEFAULT 0,
    "confirm_response" JSONB,
    "created_by_user_id" TEXT,
    "committed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_import_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prospect_import_rows" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "row_number" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "outcome_code" TEXT,
    "message" TEXT,
    "prospect_id" TEXT,

    CONSTRAINT "prospect_import_rows_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prospect_import_batches_idempotency_key_key" ON "prospect_import_batches"("idempotency_key");

CREATE INDEX "prospect_import_batches_created_at_id_idx" ON "prospect_import_batches"("created_at" DESC, "id" DESC);

CREATE INDEX "prospect_import_batches_content_sha256_contract_version_ext_idx" ON "prospect_import_batches"("content_sha256", "contract_version", "external_research_namespace");

CREATE UNIQUE INDEX "prospect_import_rows_batch_row_key" ON "prospect_import_rows"("batch_id", "row_number");

CREATE INDEX "prospect_import_rows_prospect_id_idx" ON "prospect_import_rows"("prospect_id");

ALTER TABLE "prospect_import_batches" ADD CONSTRAINT "prospect_import_batches_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "prospect_import_rows" ADD CONSTRAINT "prospect_import_rows_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "prospect_import_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "prospect_import_rows" ADD CONSTRAINT "prospect_import_rows_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE SET NULL ON UPDATE CASCADE;