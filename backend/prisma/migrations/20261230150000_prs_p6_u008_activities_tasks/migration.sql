-- PRS-U-P6-008 — prospect CRM activities + tasks

CREATE TYPE "ProspectActivityType" AS ENUM (
  'CALL',
  'EMAIL_LOG',
  'MEETING',
  'DEMO',
  'OFFER',
  'NOTE',
  'RESEARCH_ADMISSION',
  'IMPORT',
  'AI_REVIEW',
  'LIFECYCLE_CHANGE',
  'CONVERSION_STEP'
);

CREATE TYPE "ProspectTaskStatus" AS ENUM (
  'OPEN',
  'DONE',
  'CANCELLED'
);

ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-activity-write';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-task-write';
ALTER TYPE "PlatformPermissionKey" ADD VALUE IF NOT EXISTS 'master-prospects-task-assign';

CREATE TABLE "prospect_activities" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "activity_type" "ProspectActivityType" NOT NULL,
    "summary" TEXT,
    "body" TEXT,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_activities_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "prospect_tasks" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "due_at" TIMESTAMP(3),
    "status" "ProspectTaskStatus" NOT NULL DEFAULT 'OPEN',
    "assignee_user_id" TEXT,
    "created_by_user_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_tasks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "prospect_activities_prospect_id_occurred_at_idx" ON "prospect_activities"("prospect_id", "occurred_at" DESC);
CREATE INDEX "prospect_tasks_prospect_id_due_at_idx" ON "prospect_tasks"("prospect_id", "due_at");
CREATE INDEX "prospect_tasks_prospect_id_status_due_at_idx" ON "prospect_tasks"("prospect_id", "status", "due_at");

ALTER TABLE "prospect_activities" ADD CONSTRAINT "prospect_activities_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prospect_activities" ADD CONSTRAINT "prospect_activities_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "prospect_tasks" ADD CONSTRAINT "prospect_tasks_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prospect_tasks" ADD CONSTRAINT "prospect_tasks_assignee_user_id_fkey" FOREIGN KEY ("assignee_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "prospect_tasks" ADD CONSTRAINT "prospect_tasks_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;