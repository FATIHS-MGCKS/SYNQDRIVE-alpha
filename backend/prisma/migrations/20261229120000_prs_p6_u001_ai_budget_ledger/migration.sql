-- PRS-U-P6-001 — platform-global PRS acquisition AI budget ledger (OP-004)

CREATE TYPE "PrsAiBudgetReservationStatus" AS ENUM ('ACTIVE', 'RECONCILED', 'RELEASED');

CREATE TABLE "prs_ai_budget_periods" (
    "id" TEXT NOT NULL,
    "namespace" TEXT NOT NULL,
    "period_year" INTEGER NOT NULL,
    "period_month" INTEGER NOT NULL,
    "consumed_eur_micros" BIGINT NOT NULL DEFAULT 0,
    "reserved_eur_micros" BIGINT NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prs_ai_budget_periods_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prs_ai_budget_reservations" (
    "id" TEXT NOT NULL,
    "period_id" TEXT NOT NULL,
    "reservation_token" TEXT NOT NULL,
    "estimated_eur_micros" BIGINT NOT NULL,
    "consumed_eur_micros" BIGINT NOT NULL DEFAULT 0,
    "status" "PrsAiBudgetReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prs_ai_budget_reservations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "prs_ai_budget_periods_namespace_month_key" ON "prs_ai_budget_periods"("namespace", "period_year", "period_month");

CREATE UNIQUE INDEX "prs_ai_budget_reservations_reservation_token_key" ON "prs_ai_budget_reservations"("reservation_token");

CREATE INDEX "prs_ai_budget_reservations_period_id_status_idx" ON "prs_ai_budget_reservations"("period_id", "status");

ALTER TABLE "prs_ai_budget_reservations" ADD CONSTRAINT "prs_ai_budget_reservations_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "prs_ai_budget_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;