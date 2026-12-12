-- HM-P2 P2-B: webhook delivery idempotency inbox (HM-F-026)

CREATE TABLE "hm_webhook_deliveries" (
    "id" TEXT NOT NULL,
    "delivery_id" TEXT NOT NULL,
    "app_container_type" "HmAppContainerType" NOT NULL,
    "event_type" TEXT,
    "payload_sha256" TEXT,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hm_webhook_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "uq_hm_webhook_delivery" ON "hm_webhook_deliveries"("delivery_id", "app_container_type");

CREATE INDEX "hm_webhook_deliveries_processed_at_idx" ON "hm_webhook_deliveries"("processed_at");