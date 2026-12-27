-- OPD-02 free-license governance (SUB-P2-PR-022)
-- Apply via platform migration pipeline; tables are referenced with raw SQL until Prisma slice lands.

CREATE TABLE IF NOT EXISTS billing_free_license_grants (
  id UUID PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_keys_json JSONB NOT NULL,
  granted_by_user_id UUID NOT NULL,
  justification TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  owner_approval_reference TEXT,
  marker_type TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revoked_by_user_id UUID
);

CREATE INDEX IF NOT EXISTS billing_free_license_grants_org_idx
  ON billing_free_license_grants (organization_id);

CREATE INDEX IF NOT EXISTS billing_free_license_grants_org_status_idx
  ON billing_free_license_grants (organization_id, status);

CREATE TABLE IF NOT EXISTS billing_free_license_audit_events (
  id UUID PRIMARY KEY,
  grant_id UUID NOT NULL REFERENCES billing_free_license_grants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_user_id UUID NOT NULL,
  payload_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS billing_free_license_audit_org_idx
  ON billing_free_license_audit_events (organization_id);

CREATE INDEX IF NOT EXISTS billing_free_license_audit_grant_idx
  ON billing_free_license_audit_events (grant_id);