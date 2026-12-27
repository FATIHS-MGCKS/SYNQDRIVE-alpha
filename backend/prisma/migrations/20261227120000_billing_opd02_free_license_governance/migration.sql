-- OPD-02 free-license governance (SUB-P2-PR-022)

CREATE TYPE "BillingFreeLicenseGrantStatus" AS ENUM ('ACTIVE', 'REVOKED', 'EXPIRED');

CREATE TYPE "BillingFreeLicenseAuditAction" AS ENUM ('GRANT', 'REVOKE', 'EXPIRE');

CREATE TABLE "billing_free_license_grants" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "product_keys_json" JSONB NOT NULL,
    "granted_by_user_id" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "valid_from" TIMESTAMPTZ(6) NOT NULL,
    "valid_to" TIMESTAMPTZ(6),
    "owner_approval_reference" TEXT,
    "marker_type" TEXT NOT NULL,
    "status" "BillingFreeLicenseGrantStatus" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_user_id" TEXT,

    CONSTRAINT "billing_free_license_grants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "billing_free_license_audit_events" (
    "id" TEXT NOT NULL,
    "grant_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "action" "BillingFreeLicenseAuditAction" NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "payload_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_free_license_audit_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "billing_free_license_grants_organization_id_idx" ON "billing_free_license_grants"("organization_id");

CREATE INDEX "billing_free_license_grants_organization_id_status_idx" ON "billing_free_license_grants"("organization_id", "status");

CREATE INDEX "billing_free_license_audit_events_organization_id_idx" ON "billing_free_license_audit_events"("organization_id");

CREATE INDEX "billing_free_license_audit_events_grant_id_idx" ON "billing_free_license_audit_events"("grant_id");

ALTER TABLE "billing_free_license_grants" ADD CONSTRAINT "billing_free_license_grants_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_free_license_audit_events" ADD CONSTRAINT "billing_free_license_audit_events_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "billing_free_license_grants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "billing_free_license_audit_events" ADD CONSTRAINT "billing_free_license_audit_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;