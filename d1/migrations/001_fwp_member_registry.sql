-- FWP Member Registry (Cloudflare D1 / SQLite)
-- Idempotent migration for Forum Wakaf Produktif institutional member registry.
-- Intentionally separate from EmDash CMS tables (_emdash_*).

CREATE TABLE IF NOT EXISTS fwp_organizations (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  legal_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  organization_type TEXT NOT NULL DEFAULT 'nazhir',
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  stbpn_number TEXT,
  province TEXT,
  city TEXT,
  website TEXT,
  official_email TEXT,
  official_phone TEXT,
  leader_name TEXT,
  public_consent INTEGER NOT NULL DEFAULT 0,
  data_source TEXT NOT NULL DEFAULT 'web_form',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_organizations_status
  ON fwp_organizations(verification_status, public_consent);
CREATE INDEX IF NOT EXISTS idx_fwp_organizations_stbpn
  ON fwp_organizations(stbpn_number);
CREATE INDEX IF NOT EXISTS idx_fwp_organizations_province
  ON fwp_organizations(province);

CREATE TABLE IF NOT EXISTS fwp_membership_applications (
  id TEXT PRIMARY KEY,
  reference_code TEXT UNIQUE NOT NULL,
  organization_id TEXT NOT NULL REFERENCES fwp_organizations(id),
  tier_code TEXT NOT NULL,
  tier_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','submitted','documents_incomplete','under_review','approved','rejected','withdrawn')),
  reviewer_email TEXT,
  review_notes TEXT,
  submitted_at TEXT,
  decided_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_applications_org_status
  ON fwp_membership_applications(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_fwp_applications_status_created
  ON fwp_membership_applications(status, created_at);

CREATE TABLE IF NOT EXISTS fwp_memberships (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL UNIQUE REFERENCES fwp_organizations(id),
  member_number TEXT UNIQUE NOT NULL,
  tier_code TEXT NOT NULL,
  tier_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending_activation','active','grace_period','suspended','inactive','resigned','terminated','honorary')),
  valid_from TEXT,
  valid_until TEXT,
  activated_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_memberships_status
  ON fwp_memberships(status);

CREATE TABLE IF NOT EXISTS fwp_audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_audit_logs_entity
  ON fwp_audit_logs(entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS idx_fwp_audit_logs_created
  ON fwp_audit_logs(created_at);
