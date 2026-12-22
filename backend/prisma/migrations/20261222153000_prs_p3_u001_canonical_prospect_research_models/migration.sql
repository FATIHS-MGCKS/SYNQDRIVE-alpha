-- PRS-U-P3-001: canonical prospect + research snapshot models (additive M1)

-- CreateEnum
CREATE TYPE "ProspectResearchAdmissionSource" AS ENUM ('IMPORT', 'AI_PROPOSAL', 'MANUAL', 'LEGACY_BACKFILL');

-- CreateEnum
CREATE TYPE "ProspectResearchSnapshotStatus" AS ENUM ('PENDING', 'ADMITTED', 'SUPERSEDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ProspectYesNoUnknown" AS ENUM ('YES', 'NO', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProspectFleetEvidenceConfidence" AS ENUM ('CONFIRMED', 'ESTIMATED', 'LOWER_BOUND_ONLY', 'RANGE', 'UNKNOWN', 'CONTRADICTORY_LISTING');

-- CreateEnum
CREATE TYPE "ProspectWebsiteOperationalStatus" AS ENUM ('ACCESSIBLE', 'INACCESSIBLE', 'UNDER_CONSTRUCTION', 'MAINTENANCE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProspectBookingAccessibility" AS ENUM ('PUBLIC', 'MEMBER_ONLY', 'EXTERNAL_REDIRECT', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProspectBookingVerificationStatus" AS ENUM ('VERIFIED', 'NOT_VERIFIED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProspectSynqdrivePotentialBand" AS ENUM ('VERY_HIGH', 'HIGH', 'MEDIUM_HIGH', 'MEDIUM', 'MEDIUM_LOW', 'LOW', 'UNKNOWN', 'QUALIFICATION_REQUIRED', 'LEGAL_REVIEW_REQUIRED', 'LEGAL_AND_QUALIFICATION');

-- CreateEnum
CREATE TYPE "ProspectQualificationRequirement" AS ENUM ('NONE', 'QUALIFICATION_REQUIRED', 'LEGAL_REVIEW_REQUIRED', 'LEGAL_AND_QUALIFICATION');

-- CreateEnum
CREATE TYPE "ProspectGeocodeSource" AS ENUM ('MAPBOX', 'MANUAL_PIN', 'IMPORT', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ProspectResearchSourceTrustTier" AS ENUM ('PRIMARY', 'SECONDARY', 'TERTIARY', 'UNKNOWN');

-- AlterTable
ALTER TABLE "prospects" ADD COLUMN     "lock_version" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "export_record_ref" TEXT,
ADD COLUMN     "external_research_namespace" TEXT,
ADD COLUMN     "external_research_id" TEXT,
ADD COLUMN     "assigned_to_user_id" TEXT,
ADD COLUMN     "current_admitted_snapshot_id" TEXT,
ADD COLUMN     "internal_acquisition_notes" TEXT,
ADD COLUMN     "created_by_user_id" TEXT,
ADD COLUMN     "updated_by_user_id" TEXT;

-- CreateTable
CREATE TABLE "prospect_company_identities" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "brand_name" TEXT,
    "business_category" TEXT,
    "legal_name_normalized" TEXT,
    "domain_normalized" TEXT,
    "phone_normalized" TEXT,
    "email_normalized" TEXT,
    "vat_id_normalized" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_company_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_locations" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "street" TEXT,
    "postal_code" TEXT,
    "city" TEXT,
    "state_region" TEXT,
    "country" CHAR(2),
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "geocode_source" "ProspectGeocodeSource",
    "geocode_accuracy" TEXT,
    "verified_at" TIMESTAMP(3),
    "unlocated_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_contacts" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "contact_name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "role_label" TEXT,
    "email_normalized" TEXT,
    "phone_normalized" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_digital_presences" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "website_url" TEXT,
    "instagram_url" TEXT,
    "facebook_url" TEXT,
    "website_exists" "ProspectYesNoUnknown",
    "website_operational_status" "ProspectWebsiteOperationalStatus",
    "website_observation_verbatim" TEXT,
    "booking_capability_observed" "ProspectYesNoUnknown",
    "booking_accessibility" "ProspectBookingAccessibility",
    "booking_verification_status" "ProspectBookingVerificationStatus",
    "booking_observation_verbatim" TEXT,
    "external_booking_platform" TEXT,
    "booking_system" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_digital_presences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_fleet_profiles" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "fleet_count_exact" INTEGER,
    "fleet_count_estimate" INTEGER,
    "fleet_count_lower_bound" INTEGER,
    "fleet_count_upper_bound" INTEGER,
    "fleet_count_range_verbatim" TEXT,
    "vehicle_classes_count" INTEGER,
    "classified_ads_count" INTEGER,
    "advertised_vehicles_count" INTEGER,
    "fleet_evidence_confidence" "ProspectFleetEvidenceConfidence",
    "fleet_observation_verbatim" TEXT,
    "fleet_status_text" TEXT,
    "synqdrive_potential_band" "ProspectSynqdrivePotentialBand",
    "synqdrive_potential_verbatim" TEXT,
    "qualification_requirement" "ProspectQualificationRequirement",
    "compliance_restriction_notes" TEXT,
    "research_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prospect_fleet_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_research_snapshots" (
    "id" TEXT NOT NULL,
    "prospect_id" TEXT NOT NULL,
    "sequence_number" INTEGER NOT NULL,
    "contract_version" TEXT NOT NULL,
    "admission_source" "ProspectResearchAdmissionSource" NOT NULL,
    "status" "ProspectResearchSnapshotStatus" NOT NULL DEFAULT 'PENDING',
    "researched_at" DATE,
    "row_payload" JSONB NOT NULL,
    "content_sha256" TEXT,
    "admitted_at" TIMESTAMP(3),
    "superseded_at" TIMESTAMP(3),
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_research_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospect_research_sources" (
    "id" TEXT NOT NULL,
    "snapshot_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "retrieved_at" TIMESTAMP(3),
    "trust_tier" "ProspectResearchSourceTrustTier" NOT NULL DEFAULT 'UNKNOWN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospect_research_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prospects_export_record_ref_key" ON "prospects"("export_record_ref");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_current_admitted_snapshot_id_key" ON "prospects"("current_admitted_snapshot_id");

-- CreateIndex
CREATE UNIQUE INDEX "prospects_external_research_namespace_id_key" ON "prospects"("external_research_namespace", "external_research_id");

-- CreateIndex
CREATE INDEX "prospects_assigned_to_user_id_idx" ON "prospects"("assigned_to_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "prospect_company_identities_prospect_id_key" ON "prospect_company_identities"("prospect_id");

-- CreateIndex
CREATE INDEX "prospect_company_identities_domain_normalized_idx" ON "prospect_company_identities"("domain_normalized");

-- CreateIndex
CREATE INDEX "prospect_company_identities_vat_id_normalized_idx" ON "prospect_company_identities"("vat_id_normalized");

-- CreateIndex
CREATE INDEX "prospect_locations_prospect_id_idx" ON "prospect_locations"("prospect_id");

-- CreateIndex
CREATE INDEX "prospect_locations_prospect_id_is_primary_idx" ON "prospect_locations"("prospect_id", "is_primary");

-- CreateIndex
CREATE INDEX "prospect_contacts_prospect_id_idx" ON "prospect_contacts"("prospect_id");

-- CreateIndex
CREATE INDEX "prospect_contacts_prospect_id_is_primary_idx" ON "prospect_contacts"("prospect_id", "is_primary");

-- CreateIndex
CREATE UNIQUE INDEX "prospect_digital_presences_prospect_id_key" ON "prospect_digital_presences"("prospect_id");

-- CreateIndex
CREATE UNIQUE INDEX "prospect_fleet_profiles_prospect_id_key" ON "prospect_fleet_profiles"("prospect_id");

-- CreateIndex
CREATE UNIQUE INDEX "prospect_research_snapshots_prospect_sequence_key" ON "prospect_research_snapshots"("prospect_id", "sequence_number");

-- CreateIndex
CREATE INDEX "prospect_research_snapshots_prospect_id_status_idx" ON "prospect_research_snapshots"("prospect_id", "status");

-- CreateIndex
CREATE INDEX "prospect_research_snapshots_prospect_id_admitted_at_idx" ON "prospect_research_snapshots"("prospect_id", "admitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "prospect_research_sources_snapshot_sort_key" ON "prospect_research_sources"("snapshot_id", "sort_order");

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_assigned_to_user_id_fkey" FOREIGN KEY ("assigned_to_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospects" ADD CONSTRAINT "prospects_current_admitted_snapshot_id_fkey" FOREIGN KEY ("current_admitted_snapshot_id") REFERENCES "prospect_research_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_company_identities" ADD CONSTRAINT "prospect_company_identities_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_locations" ADD CONSTRAINT "prospect_locations_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_contacts" ADD CONSTRAINT "prospect_contacts_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_digital_presences" ADD CONSTRAINT "prospect_digital_presences_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_fleet_profiles" ADD CONSTRAINT "prospect_fleet_profiles_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_research_snapshots" ADD CONSTRAINT "prospect_research_snapshots_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "prospects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_research_snapshots" ADD CONSTRAINT "prospect_research_snapshots_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospect_research_sources" ADD CONSTRAINT "prospect_research_sources_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "prospect_research_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;