-- FWP V2: Partnership Inquiries & Privacy-Safe Analytics
-- Idempotent migration safe for Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS fwp_partnership_inquiries (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  organization_name TEXT NOT NULL,
  partner_type TEXT NOT NULL,
  pic_name TEXT NOT NULL,
  pic_role TEXT,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  collaboration_model TEXT NOT NULL,
  project_interest TEXT,
  summary TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_partnership_inquiries_status_created
  ON fwp_partnership_inquiries (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fwp_partnership_inquiries_created
  ON fwp_partnership_inquiries (created_at DESC);

CREATE TABLE IF NOT EXISTS fwp_analytics_events (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  page_path TEXT NOT NULL,
  target_href TEXT,
  label TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fwp_analytics_events_name_created
  ON fwp_analytics_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fwp_analytics_events_path_created
  ON fwp_analytics_events (page_path, created_at DESC);
