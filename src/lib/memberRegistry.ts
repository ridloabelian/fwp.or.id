import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { members as canonicalMembers, programs as canonicalPrograms } from '../data/about';

export type StorageBackend = 'supabase' | 'd1' | 'none';

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'documents_incomplete'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'withdrawn';

export type ReviewActionStatus = ApplicationStatus | 'suspended';

export type MembershipStatus =
  | 'pending_activation'
  | 'active'
  | 'grace_period'
  | 'suspended'
  | 'inactive'
  | 'resigned'
  | 'terminated'
  | 'honorary';

export interface TierDefinition {
  code: 'silver' | 'gold' | 'platinum';
  name: string;
  feeAmount: number;
  feeLabel: string;
}

export interface PublicMemberProgram {
  id: number;
  name: string;
  pic: string;
  contact: string;
  account: string;
  description: string;
  program: string;
  programDetail: string;
  socialMedia?: string;
  website?: string;
  youtube?: string;
}

export interface PublicMemberRecord {
  no: number | null;
  id: string;
  slug: string;
  name: string;
  yayasan: string;
  stbpn: string;
  region: string;
  city: string | null;
  website: string | null;
  organizationType: string;
  source: 'registry' | 'bwi-stbpn';
  verificationStatus: 'verified' | 'bwi-stbpn';
  memberNumber: string | null;
  tierCode: string | null;
  tierName: string | null;
  programInfo: PublicMemberProgram | null;
  relatedPrograms: PublicMemberProgram[];
}

export interface ApplicationSubmissionInput {
  lembaga?: unknown;
  ketua?: unknown;
  stbpn?: unknown;
  wilayah?: unknown;
  province?: unknown;
  city?: unknown;
  website?: unknown;
  hp?: unknown;
  email?: unknown;
  jenis?: unknown;
  tierCode?: unknown;
  organizationType?: unknown;
  consent?: unknown;
  publicConsent?: unknown;
  companyWebsite?: unknown; // Honeypot field — must stay empty
}

export interface ApplicationSubmissionResult {
  ok: boolean;
  status: number;
  code?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  referenceCode?: string;
  applicationId?: string;
  organizationId?: string;
  storageBackend?: StorageBackend;
  duplicateHint?: string | null;
  waConfirmUrl?: string;
}

export interface AdminActor {
  email: string;
  role?: string | number | null;
  name?: string | null;
}

export interface AdminApplicationRecord {
  id: string;
  referenceCode: string;
  organizationId: string;
  slug: string;
  legalName: string;
  displayName: string;
  organizationType: string;
  verificationStatus: string;
  stbpnNumber: string | null;
  province: string | null;
  city: string | null;
  website: string | null;
  officialEmail: string | null;
  officialPhone: string | null;
  leaderName: string | null;
  publicConsent: boolean;
  dataSource: string;
  tierCode: string;
  tierName: string;
  status: ApplicationStatus;
  reviewerEmail: string | null;
  reviewNotes: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  memberNumber: string | null;
  membershipStatus: MembershipStatus | null;
  validFrom: string | null;
  validUntil: string | null;
}

export interface AdminOrganizationRecord {
  id: string;
  slug: string;
  legalName: string;
  displayName: string;
  organizationType: string;
  verificationStatus: string;
  stbpnNumber: string | null;
  province: string | null;
  city: string | null;
  website: string | null;
  officialEmail: string | null;
  officialPhone: string | null;
  leaderName: string | null;
  publicConsent: boolean;
  dataSource: string;
  memberNumber: string | null;
  tierCode: string | null;
  tierName: string | null;
  membershipStatus: string | null;
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: string | null;
  afterJson: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ReviewDecisionResult {
  ok: boolean;
  status: number;
  error?: string;
  application?: AdminApplicationRecord;
  memberNumber?: string | null;
  storageBackend?: StorageBackend;
}

export interface ConsentUpdateResult {
  ok: boolean;
  status: number;
  error?: string;
  organization?: AdminOrganizationRecord;
  storageBackend?: StorageBackend;
}

const FWP_WHATSAPP_NUMBER = '6281389667055';

const TIER_DEFINITIONS: Record<'silver' | 'gold' | 'platinum', TierDefinition> = {
  silver: {
    code: 'silver',
    name: 'Anggota Biasa (Silver)',
    feeAmount: 2000000,
    feeLabel: 'Rp 2.000.000 / tahun',
  },
  gold: {
    code: 'gold',
    name: 'Anggota Luar Biasa (Gold)',
    feeAmount: 2000000,
    feeLabel: 'Rp 2.000.000 / tahun',
  },
  platinum: {
    code: 'platinum',
    name: 'Anggota Kehormatan (Platinum)',
    feeAmount: 15000000,
    feeLabel: 'Rp 15.000.000 / tahun',
  },
};

const VALID_REVIEW_STATUSES = new Set<ReviewActionStatus>([
  'draft',
  'submitted',
  'documents_incomplete',
  'under_review',
  'approved',
  'rejected',
  'withdrawn',
  'suspended',
]);

const NOTES_REQUIRED_STATUSES = new Set<ReviewActionStatus>([
  'documents_incomplete',
  'approved',
  'rejected',
  'suspended',
]);

const D1_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS fwp_organizations (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_organizations_status ON fwp_organizations(verification_status, public_consent)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_organizations_stbpn ON fwp_organizations(stbpn_number)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_organizations_province ON fwp_organizations(province)`,
  `CREATE TABLE IF NOT EXISTS fwp_membership_applications (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_applications_org_status ON fwp_membership_applications(organization_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_applications_status_created ON fwp_membership_applications(status, created_at)`,
  `CREATE TABLE IF NOT EXISTS fwp_memberships (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_memberships_status ON fwp_memberships(status)`,
  `CREATE TABLE IF NOT EXISTS fwp_audit_logs (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_audit_logs_entity ON fwp_audit_logs(entity_type, entity_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_audit_logs_created ON fwp_audit_logs(created_at)`,
];

const ensuredD1Map = new WeakMap<object, Promise<void>>();

/**
 * Shared member slug contract (identical across directory, detail pages, and sitemap).
 */
export function toMemberSlug(name: unknown): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function getRuntimeEnv(): Promise<Record<string, unknown>> {
  try {
    const mod = (await import('cloudflare:workers')) as unknown as {
      env?: Record<string, unknown>;
    };
    return (mod?.env ?? {}) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readProcessEnv(key: string): string {
  if (typeof process !== 'undefined' && process.env) {
    return cleanString(process.env[key]);
  }
  return '';
}

function readImportMetaEnv(key: string): string {
  const metaEnv = import.meta.env as Record<string, unknown> | undefined;
  return cleanString(metaEnv?.[key]);
}

interface ResolvedRuntimeStorage {
  db: D1Database | null;
  supabaseUrl: string;
  supabaseKey: string;
  supabaseIsServiceRole: boolean;
  readBackend: StorageBackend;
  writeBackend: StorageBackend;
}

async function resolveRuntimeStorage(): Promise<ResolvedRuntimeStorage> {
  const env = await getRuntimeEnv();

  const maybeDb = env.DB;
  const db =
    maybeDb && typeof (maybeDb as D1Database).prepare === 'function'
      ? (maybeDb as D1Database)
      : null;

  const supabaseUrl =
    cleanString(env.SUPABASE_URL) ||
    readImportMetaEnv('SUPABASE_URL') ||
    readImportMetaEnv('PUBLIC_SUPABASE_URL') ||
    readImportMetaEnv('VITE_SUPABASE_URL') ||
    readProcessEnv('SUPABASE_URL') ||
    readProcessEnv('PUBLIC_SUPABASE_URL') ||
    readProcessEnv('VITE_SUPABASE_URL');

  const serviceRoleKey =
    cleanString(env.SUPABASE_SERVICE_ROLE_KEY) ||
    readImportMetaEnv('SUPABASE_SERVICE_ROLE_KEY') ||
    readProcessEnv('SUPABASE_SERVICE_ROLE_KEY');

  const anonKey =
    cleanString(env.SUPABASE_ANON_KEY) ||
    readImportMetaEnv('SUPABASE_ANON_KEY') ||
    readImportMetaEnv('PUBLIC_SUPABASE_ANON_KEY') ||
    readImportMetaEnv('VITE_SUPABASE_ANON_KEY') ||
    readProcessEnv('SUPABASE_ANON_KEY') ||
    readProcessEnv('PUBLIC_SUPABASE_ANON_KEY') ||
    readProcessEnv('VITE_SUPABASE_ANON_KEY');

  const supabaseKey = serviceRoleKey || anonKey;
  const hasSupabase = Boolean(supabaseUrl && supabaseKey);
  const supabaseIsServiceRole = Boolean(supabaseUrl && serviceRoleKey);

  let readBackend: StorageBackend = 'none';
  if (hasSupabase) readBackend = 'supabase';
  else if (db) readBackend = 'd1';

  let writeBackend: StorageBackend = 'none';
  if (supabaseIsServiceRole) writeBackend = 'supabase';
  else if (db) writeBackend = 'd1';
  else if (hasSupabase) writeBackend = 'supabase';

  return {
    db,
    supabaseUrl,
    supabaseKey,
    supabaseIsServiceRole,
    readBackend,
    writeBackend,
  };
}

export async function getStorageBackendStatus(): Promise<StorageBackend> {
  const resolved = await resolveRuntimeStorage();
  return resolved.writeBackend;
}

function createServerSupabaseClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function ensureMemberRegistryTables(db: D1Database): Promise<void> {
  const existing = ensuredD1Map.get(db);
  if (existing) {
    return existing;
  }

  const runPromise = (async () => {
    for (const stmt of D1_DDL_STATEMENTS) {
      await db.prepare(stmt).run();
    }
  })().catch((err) => {
    ensuredD1Map.delete(db);
    throw err;
  });

  ensuredD1Map.set(db, runPromise);
  return runPromise;
}

function normalizeMatchText(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/baitulmaal/g, 'baitul mal')
    .replace(/warior/g, 'warrior')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchProgramsForMember(member: {
  name?: string | null;
  yayasan?: string | null;
  stbpn?: string | null;
}): {
  programInfo: PublicMemberProgram | null;
  relatedPrograms: PublicMemberProgram[];
} {
  const stbpn = cleanString(member.stbpn);
  const nameNorm = normalizeMatchText(member.name);
  const yayasanNorm = normalizeMatchText(member.yayasan);
  const matched: PublicMemberProgram[] = [];

  for (const rawProgram of canonicalPrograms) {
    const program: PublicMemberProgram = {
      id: rawProgram.id,
      name: rawProgram.name,
      pic: rawProgram.pic,
      contact: rawProgram.contact,
      account: rawProgram.account,
      description: rawProgram.description,
      program: rawProgram.program,
      programDetail: rawProgram.programDetail,
      socialMedia: 'socialMedia' in rawProgram ? rawProgram.socialMedia : undefined,
      website: 'website' in rawProgram ? rawProgram.website : undefined,
      youtube: 'youtube' in rawProgram ? rawProgram.youtube : undefined,
    };

    const progNameNorm = normalizeMatchText(program.name);
    const progPicNorm = normalizeMatchText(program.pic);
    const progDescNorm = normalizeMatchText(program.description);

    const stbpnHit = Boolean(stbpn && program.description.includes(stbpn));
    const exactNameHit = Boolean(
      progNameNorm &&
        (progNameNorm === nameNorm ||
          progNameNorm === yayasanNorm ||
          (progNameNorm.length >= 8 &&
            (nameNorm.includes(progNameNorm) || yayasanNorm.includes(progNameNorm))) ||
          (nameNorm.length >= 8 && progNameNorm.includes(nameNorm))),
    );
    const picHit = Boolean(
      progPicNorm.length >= 8 &&
        (nameNorm.includes(progPicNorm) || yayasanNorm.includes(progPicNorm)),
    );
    const ipbHit =
      nameNorm.includes('ipb') &&
      (progNameNorm.includes('ipb') || progDescNorm.includes('nazhir ipb'));
    const bmmHit =
      (nameNorm.includes('baitul mal muamalat') || yayasanNorm.includes('baitul mal muamalat')) &&
      (progNameNorm.includes('baitul mal muamalat') || progPicNorm.includes('baitul mal muamalat'));

    if (stbpnHit || exactNameHit || picHit || ipbHit || bmmHit) {
      matched.push(program);
    }
  }

  return {
    programInfo: matched[0] ?? null,
    relatedPrograms: matched,
  };
}

export function normalizeTier(input: unknown): TierDefinition | null {
  const raw = cleanString(input).toLowerCase();
  if (!raw) return null;
  if (raw === 'silver' || raw.includes('silver') || raw.includes('anggota biasa')) {
    return TIER_DEFINITIONS.silver;
  }
  if (raw === 'gold' || raw.includes('gold') || raw.includes('luar biasa')) {
    return TIER_DEFINITIONS.gold;
  }
  if (raw === 'platinum' || raw.includes('platinum') || raw.includes('kehormatan')) {
    return TIER_DEFINITIONS.platinum;
  }
  return null;
}

export function normalizeWebsiteUrl(raw: unknown): string | null {
  const trimmed = cleanString(raw);
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseWilayah(
  wilayahRaw: string,
  provinceExplicit: string,
  cityExplicit: string,
): { province: string | null; city: string | null } {
  if (provinceExplicit || cityExplicit) {
    return {
      province: provinceExplicit || null,
      city: cityExplicit || null,
    };
  }
  if (!wilayahRaw) {
    return { province: null, city: null };
  }
  const parts = wilayahRaw
    .split(/[\/,]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      province: parts[0],
      city: parts.slice(1).join(', '),
    };
  }
  return { province: parts[0] ?? wilayahRaw, city: null };
}

export function buildWaConfirmUrl(
  fields: {
    lembaga: string;
    ketua: string;
    wilayah?: string | null;
    stbpn?: string | null;
    hp: string;
    email: string;
    jenis: string;
  },
  referenceCode?: string | null,
): string {
  const lines = [
    'Assalamualaikum wr. wb. Kami mengajukan pendaftaran keanggotaan lembaga di Forum Wakaf Produktif.',
    '',
    '*Data Pendaftaran Lembaga:*',
    ...(referenceCode ? [`- Kode Referensi: ${referenceCode}`] : []),
    `- Nama Lembaga: ${fields.lembaga}`,
    `- Nama Ketua / Pimpinan: ${fields.ketua}`,
    `- Wilayah / Provinsi: ${fields.wilayah || '-'}`,
    `- No. STBPN (BWI): ${fields.stbpn || '-'}`,
    `- No. HP / WhatsApp: ${fields.hp}`,
    `- Email Resmi: ${fields.email}`,
    `- Kategori Keanggotaan: ${fields.jenis}`,
    '',
    'Mohon arahan verifikasi dokumen legalitas dan langkah aktivasi selanjutnya. Terima kasih.',
  ];
  return `https://wa.me/${FWP_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function generateReferenceCode(year: number): string {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `REG-${year}-${suffix}`;
}

function formatRoleLabel(role: string | number | null | undefined): string {
  if (typeof role === 'string' && role.trim()) return role.trim();
  switch (Number(role)) {
    case 50:
      return 'admin';
    case 40:
      return 'editor';
    case 30:
      return 'author';
    case 20:
      return 'contributor';
    case 10:
      return 'subscriber';
    default:
      return 'staff';
  }
}

function formatIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function computeOneYearValidity(now: Date): { validFrom: string; validUntil: string } {
  const validFrom = formatIsoDateOnly(now);
  const until = new Date(now.getTime());
  until.setUTCFullYear(until.getUTCFullYear() + 1);
  return {
    validFrom,
    validUntil: formatIsoDateOnly(until),
  };
}

function parseReferenceCodeFromNotes(notes: string | null | undefined, fallbackId: string): string {
  if (notes) {
    const match = /\b(REG-\d{4}-[A-Z0-9]{4,10})\b/.exec(notes);
    if (match) return match[1];
  }
  return `REG-2026-${fallbackId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

function buildCanonicalMemberRecords(): PublicMemberRecord[] {
  return canonicalMembers.map((item) => {
    const { programInfo, relatedPrograms } = matchProgramsForMember(item);
    return {
      no: item.no,
      id: `bwi-${item.no}`,
      slug: toMemberSlug(item.name),
      name: item.name,
      yayasan: item.yayasan,
      stbpn: item.stbpn,
      region: item.region,
      city: null,
      website: programInfo?.website ? normalizeWebsiteUrl(programInfo.website) : null,
      organizationType: 'nazhir',
      source: 'bwi-stbpn',
      verificationStatus: 'bwi-stbpn',
      memberNumber: null,
      tierCode: null,
      tierName: null,
      programInfo,
      relatedPrograms,
    };
  });
}

interface VerifiedDbMemberRow {
  id: string;
  slug: string;
  legalName: string;
  displayName: string;
  organizationType: string;
  stbpnNumber: string | null;
  province: string | null;
  city: string | null;
  website: string | null;
  memberNumber: string | null;
  tierCode: string | null;
  tierName: string | null;
}

function mergePublicMembers(dbRows: VerifiedDbMemberRow[]): PublicMemberRecord[] {
  const merged = buildCanonicalMemberRecords();

  // Count how many canonical records share an STBPN so shared/duplicate STBPN numbers
  // (#46 and #49 in about.js) only auto-match when unambiguous or slug-identical.
  const canonicalStbpnCounts = new Map<string, number>();
  for (const item of merged) {
    if (item.stbpn) {
      canonicalStbpnCounts.set(item.stbpn, (canonicalStbpnCounts.get(item.stbpn) ?? 0) + 1);
    }
  }

  for (const row of dbRows) {
    const rowSlug = row.slug || toMemberSlug(row.displayName || row.legalName);
    const stbpn = cleanString(row.stbpnNumber);
    const canonicalIdx = merged.findIndex((item) => {
      if (item.slug === rowSlug) return true;
      if (stbpn && item.stbpn === stbpn && (canonicalStbpnCounts.get(stbpn) ?? 0) === 1) {
        return true;
      }
      return false;
    });

    if (canonicalIdx >= 0) {
      const existing = merged[canonicalIdx];
      merged[canonicalIdx] = {
        ...existing,
        city: row.city || existing.city,
        website: normalizeWebsiteUrl(row.website) || existing.website,
        source: 'registry',
        verificationStatus: 'verified',
        memberNumber: row.memberNumber || existing.memberNumber,
        tierCode: row.tierCode || existing.tierCode,
        tierName: row.tierName || existing.tierName,
      };
    } else {
      const { programInfo, relatedPrograms } = matchProgramsForMember({
        name: row.displayName || row.legalName,
        yayasan: row.legalName,
        stbpn,
      });
      merged.push({
        no: null,
        id: row.id,
        slug: rowSlug,
        name: row.displayName || row.legalName,
        yayasan: row.legalName || row.displayName,
        stbpn,
        region: row.province || 'Nasional',
        city: row.city || null,
        website: normalizeWebsiteUrl(row.website) || (programInfo?.website ? normalizeWebsiteUrl(programInfo.website) : null),
        organizationType: row.organizationType || 'nazhir',
        source: 'registry',
        verificationStatus: 'verified',
        memberNumber: row.memberNumber,
        tierCode: row.tierCode,
        tierName: row.tierName,
        programInfo,
        relatedPrograms,
      });
    }
  }

  return merged;
}

async function fetchVerifiedMembersFromD1(db: D1Database): Promise<VerifiedDbMemberRow[]> {
  await ensureMemberRegistryTables(db);
  const { results } = await db
    .prepare(
      `SELECT
         o.id,
         o.slug,
         o.legal_name,
         o.display_name,
         o.organization_type,
         o.stbpn_number,
         o.province,
         o.city,
         o.website,
         m.member_number,
         m.tier_code,
         m.tier_name
       FROM fwp_organizations o
       INNER JOIN fwp_memberships m ON m.organization_id = o.id
       WHERE o.verification_status = 'verified'
         AND o.public_consent = 1
         AND m.status IN ('active', 'honorary')
       ORDER BY o.display_name ASC`,
    )
    .all<Record<string, unknown>>();

  return (results ?? []).map((row) => ({
    id: String(row.id ?? ''),
    slug: String(row.slug ?? ''),
    legalName: String(row.legal_name ?? ''),
    displayName: String(row.display_name ?? ''),
    organizationType: String(row.organization_type ?? 'nazhir'),
    stbpnNumber: row.stbpn_number ? String(row.stbpn_number) : null,
    province: row.province ? String(row.province) : null,
    city: row.city ? String(row.city) : null,
    website: row.website ? String(row.website) : null,
    memberNumber: row.member_number ? String(row.member_number) : null,
    tierCode: row.tier_code ? String(row.tier_code) : null,
    tierName: row.tier_name ? String(row.tier_name) : null,
  }));
}

async function fetchVerifiedMembersFromSupabase(
  client: SupabaseClient,
  isServiceRole: boolean,
): Promise<VerifiedDbMemberRow[]> {
  const { data: viewRows, error } = await client
    .from('public_member_directory')
    .select('id, display_name, province, city, website, member_number, tier_code, tier_name')
    .order('display_name', { ascending: true });

  if (error || !Array.isArray(viewRows)) {
    throw error ?? new Error('Failed to load public_member_directory');
  }

  const orgMetaById = new Map<string, { legalName: string; organizationType: string; stbpn: string | null }>();
  if (isServiceRole && viewRows.length > 0) {
    const ids = viewRows.map((row) => String(row.id));
    const [orgsRes, regsRes] = await Promise.all([
      client.from('organizations').select('id, legal_name, organization_type').in('id', ids),
      client
        .from('legal_registrations')
        .select('organization_id, registration_number')
        .in('organization_id', ids)
        .eq('registration_type', 'stbpn'),
    ]);
    const stbpnByOrg = new Map<string, string>();
    for (const reg of regsRes.data ?? []) {
      stbpnByOrg.set(String(reg.organization_id), String(reg.registration_number));
    }
    for (const org of orgsRes.data ?? []) {
      const id = String(org.id);
      orgMetaById.set(id, {
        legalName: String(org.legal_name ?? ''),
        organizationType: String(org.organization_type ?? 'nazhir'),
        stbpn: stbpnByOrg.get(id) ?? null,
      });
    }
  }

  return viewRows.map((row) => {
    const id = String(row.id);
    const displayName = String(row.display_name ?? '');
    const meta = orgMetaById.get(id);
    return {
      id,
      slug: toMemberSlug(displayName),
      legalName: meta?.legalName || displayName,
      displayName,
      organizationType: meta?.organizationType || 'nazhir',
      stbpnNumber: meta?.stbpn ?? null,
      province: row.province ? String(row.province) : null,
      city: row.city ? String(row.city) : null,
      website: row.website ? String(row.website) : null,
      memberNumber: row.member_number ? String(row.member_number) : null,
      tierCode: row.tier_code ? String(row.tier_code) : null,
      tierName: row.tier_name ? String(row.tier_name) : null,
    };
  });
}

export async function getPublicMemberDirectory(filters?: {
  region?: string;
  q?: string;
}): Promise<{ members: PublicMemberRecord[]; total: number; storageBackend: StorageBackend }> {
  const storage = await resolveRuntimeStorage();
  let dbRows: VerifiedDbMemberRow[] = [];
  let activeBackend: StorageBackend = storage.readBackend;

  if (storage.readBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      dbRows = await fetchVerifiedMembersFromSupabase(client, storage.supabaseIsServiceRole);
    } catch {
      if (storage.db) {
        try {
          dbRows = await fetchVerifiedMembersFromD1(storage.db);
          activeBackend = 'd1';
        } catch {
          dbRows = [];
          activeBackend = 'none';
        }
      } else {
        dbRows = [];
        activeBackend = 'none';
      }
    }
  } else if (storage.readBackend === 'd1' && storage.db) {
    try {
      dbRows = await fetchVerifiedMembersFromD1(storage.db);
    } catch {
      dbRows = [];
    }
  }

  const allMerged = mergePublicMembers(dbRows);
  const regionFilter = cleanString(filters?.region);
  const queryFilter = cleanString(filters?.q).toLowerCase();

  const filtered = allMerged.filter((item) => {
    if (regionFilter && regionFilter.toLowerCase() !== 'semua') {
      if ((item.region || 'Lainnya').toLowerCase() !== regionFilter.toLowerCase()) {
        return false;
      }
    }
    if (queryFilter) {
      const haystack = [
        item.name,
        item.yayasan,
        item.stbpn,
        item.region,
        item.city ?? '',
        item.memberNumber ?? '',
        item.tierName ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(queryFilter);
    }
    return true;
  });

  return {
    members: filtered,
    total: filtered.length,
    storageBackend: activeBackend,
  };
}

export async function getMemberBySlug(slug: string): Promise<PublicMemberRecord | null> {
  const normalizedTarget = toMemberSlug(slug);
  if (!normalizedTarget) return null;
  const { members } = await getPublicMemberDirectory();
  return (
    members.find((item) => item.slug === normalizedTarget || item.slug === slug) ?? null
  );
}

interface ValidatedApplicationData {
  lembaga: string;
  ketua: string;
  stbpn: string | null;
  wilayahDisplay: string | null;
  province: string | null;
  city: string | null;
  website: string | null;
  hp: string;
  email: string;
  tier: TierDefinition;
  organizationType: string;
  publicConsent: boolean;
}

function validateApplicationInput(
  payload: ApplicationSubmissionInput,
): { ok: true; data: ValidatedApplicationData } | { ok: false; error: string; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};

  // Honeypot anti-spam check
  if (cleanString(payload.companyWebsite)) {
    return {
      ok: false,
      error: 'Permintaan tidak dapat diproses.',
      fieldErrors: { companyWebsite: 'Invalid field' },
    };
  }

  const lembaga = cleanString(payload.lembaga);
  if (lembaga.length < 3 || lembaga.length > 200) {
    fieldErrors.lembaga = 'Nama lembaga wajib diisi (3–200 karakter).';
  }

  const ketua = cleanString(payload.ketua);
  if (ketua.length < 2 || ketua.length > 120) {
    fieldErrors.ketua = 'Nama ketua / pimpinan lembaga wajib diisi (2–120 karakter).';
  }

  const hp = cleanString(payload.hp);
  const hpDigits = hp.replace(/\D/g, '');
  if (!hp || hpDigits.length < 8 || hpDigits.length > 16 || !/^[0-9+\-\s()]{8,24}$/.test(hp)) {
    fieldErrors.hp = 'Nomor HP / WhatsApp PIC wajib valid (8–16 digit).';
  }

  const email = cleanString(payload.email).toLowerCase();
  if (!email || email.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    fieldErrors.email = 'Alamat email resmi lembaga tidak valid.';
  }

  const tier = normalizeTier(payload.jenis ?? payload.tierCode ?? 'silver');
  if (!tier) {
    fieldErrors.jenis = 'Kategori keanggotaan harus dipilih (Silver, Gold, atau Platinum).';
  }

  if (payload.consent !== true) {
    fieldErrors.consent = 'Pernyataan kebenaran data wajib disetujui.';
  }

  const stbpn = cleanString(payload.stbpn) || null;
  if (stbpn && stbpn.length > 60) {
    fieldErrors.stbpn = 'Nomor STBPN maksimal 60 karakter.';
  }

  const rawWebsite = cleanString(payload.website);
  const website = rawWebsite ? normalizeWebsiteUrl(rawWebsite) : null;
  if (rawWebsite && !website) {
    fieldErrors.website = 'Format website lembaga tidak valid (gunakan domain atau URL https://).';
  }

  if (Object.keys(fieldErrors).length > 0 || !tier) {
    const firstError = Object.values(fieldErrors)[0] ?? 'Mohon periksa kembali isian formulir Anda.';
    return { ok: false, error: firstError, fieldErrors };
  }

  const wilayah = cleanString(payload.wilayah);
  const provinceExplicit = cleanString(payload.province);
  const cityExplicit = cleanString(payload.city);
  const { province, city } = parseWilayah(wilayah, provinceExplicit, cityExplicit);

  const rawOrgType = cleanString(payload.organizationType);
  const organizationType =
    rawOrgType || (tier.code === 'platinum' && !stbpn ? 'non_nazhir' : 'nazhir');

  return {
    ok: true,
    data: {
      lembaga,
      ketua,
      stbpn,
      wilayahDisplay: wilayah || [province, city].filter(Boolean).join(' / ') || null,
      province,
      city,
      website,
      hp,
      email,
      tier,
      organizationType,
      publicConsent: payload.publicConsent === true,
    },
  };
}

function findCanonicalDuplicateHint(lembaga: string, stbpn: string | null): string | null {
  const slug = toMemberSlug(lembaga);
  const match = canonicalMembers.find(
    (item) =>
      (stbpn && item.stbpn === stbpn) ||
      toMemberSlug(item.name) === slug ||
      toMemberSlug(item.yayasan) === slug,
  );
  if (!match) return null;
  return `Terdeteksi kemiripan dengan data direktori BWI: ${match.name} (STBPN ${match.stbpn}). Pengajuan tetap dicatat untuk rekonsiliasi oleh Sekretariat FWP.`;
}

async function submitToD1(
  db: D1Database,
  data: ValidatedApplicationData,
): Promise<ApplicationSubmissionResult> {
  await ensureMemberRegistryTables(db);
  const now = new Date();
  const nowIso = now.toISOString();
  const year = now.getUTCFullYear();
  const baseSlug = toMemberSlug(data.lembaga) || `lembaga-${crypto.randomUUID().slice(0, 8)}`;

  let duplicateHint = findCanonicalDuplicateHint(data.lembaga, data.stbpn);

  const existingBySlug = await db
    .prepare(`SELECT id, display_name FROM fwp_organizations WHERE slug = ? LIMIT 1`)
    .bind(baseSlug)
    .first<{ id: string; display_name: string }>();

  let existingByStbpn: { id: string; display_name: string } | null = null;
  if (data.stbpn) {
    existingByStbpn = await db
      .prepare(`SELECT id, display_name FROM fwp_organizations WHERE stbpn_number = ? LIMIT 1`)
      .bind(data.stbpn)
      .first<{ id: string; display_name: string }>();
  }

  if (!duplicateHint && (existingBySlug || existingByStbpn)) {
    const matchedName = existingByStbpn?.display_name || existingBySlug?.display_name || data.lembaga;
    duplicateHint = `Terdapat pengajuan/lembaga sebelumnya dengan nama atau STBPN serupa (${matchedName}). Sekretariat akan meninjau pengajuan ini.`;
  }

  const orgSlug = existingBySlug
    ? `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`
    : baseSlug;

  const organizationId = crypto.randomUUID();
  const applicationId = crypto.randomUUID();
  const auditId = crypto.randomUUID();
  let referenceCode = generateReferenceCode(year);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const collision = await db
      .prepare(`SELECT id FROM fwp_membership_applications WHERE reference_code = ? LIMIT 1`)
      .bind(referenceCode)
      .first();
    if (!collision) break;
    referenceCode = generateReferenceCode(year);
  }

  const afterSnapshot = {
    referenceCode,
    organizationId,
    slug: orgSlug,
    legalName: data.lembaga,
    tierCode: data.tier.code,
    tierName: data.tier.name,
    stbpnNumber: data.stbpn,
    province: data.province,
    city: data.city,
    publicConsent: data.publicConsent,
    duplicateHint,
  };

  await db.batch([
    db
      .prepare(
        `INSERT INTO fwp_organizations (
          id, slug, legal_name, display_name, organization_type, verification_status,
          stbpn_number, province, city, website, official_email, official_phone,
          leader_name, public_consent, data_source, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'submitted', ?, ?, ?, ?, ?, ?, ?, ?, 'web_form', ?, ?)`,
      )
      .bind(
        organizationId,
        orgSlug,
        data.lembaga,
        data.lembaga,
        data.organizationType,
        data.stbpn,
        data.province,
        data.city,
        data.website,
        data.email,
        data.hp,
        data.ketua,
        data.publicConsent ? 1 : 0,
        nowIso,
        nowIso,
      ),
    db
      .prepare(
        `INSERT INTO fwp_membership_applications (
          id, reference_code, organization_id, tier_code, tier_name, status,
          reviewer_email, review_notes, submitted_at, decided_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'submitted', NULL, NULL, ?, NULL, ?, ?)`,
      )
      .bind(
        applicationId,
        referenceCode,
        organizationId,
        data.tier.code,
        data.tier.name,
        nowIso,
        nowIso,
        nowIso,
      ),
    db
      .prepare(
        `INSERT INTO fwp_audit_logs (
          id, actor_email, actor_role, action, entity_type, entity_id,
          before_json, after_json, notes, created_at
        ) VALUES (?, ?, 'applicant', 'application_submitted', 'membership_application', ?, NULL, ?, ?, ?)`,
      )
      .bind(
        auditId,
        data.email,
        applicationId,
        JSON.stringify(afterSnapshot),
        `Pengajuan keanggotaan ${data.tier.name} diterima melalui formulir web`,
        nowIso,
      ),
  ]);

  return {
    ok: true,
    status: 201,
    referenceCode,
    applicationId,
    organizationId,
    storageBackend: 'd1',
    duplicateHint,
    waConfirmUrl: buildWaConfirmUrl(
      {
        lembaga: data.lembaga,
        ketua: data.ketua,
        wilayah: data.wilayahDisplay,
        stbpn: data.stbpn,
        hp: data.hp,
        email: data.email,
        jenis: data.tier.name,
      },
      referenceCode,
    ),
  };
}

async function ensureSupabaseTierId(
  client: SupabaseClient,
  tier: TierDefinition,
): Promise<string> {
  const { data: rows, error } = await client
    .from('membership_tiers')
    .select('id, code')
    .eq('code', tier.code)
    .order('active_from', { ascending: false })
    .limit(1);

  if (!error && rows && rows.length > 0) {
    return String(rows[0].id);
  }

  const today = formatIsoDateOnly(new Date());
  const { data: inserted, error: insertError } = await client
    .from('membership_tiers')
    .insert({
      code: tier.code,
      name: tier.name,
      fee_amount: tier.feeAmount,
      fee_period: 'annual',
      active_from: today,
    })
    .select('id')
    .single();

  if (insertError || !inserted) {
    throw insertError ?? new Error(`Membership tier ${tier.code} unavailable`);
  }
  return String(inserted.id);
}

async function submitToSupabase(
  client: SupabaseClient,
  data: ValidatedApplicationData,
): Promise<ApplicationSubmissionResult> {
  const now = new Date();
  const nowIso = now.toISOString();
  const year = now.getUTCFullYear();
  const referenceCode = generateReferenceCode(year);

  let duplicateHint = findCanonicalDuplicateHint(data.lembaga, data.stbpn);

  const [tierId, orgDupRes, stbpnDupRes] = await Promise.all([
    ensureSupabaseTierId(client, data.tier),
    client
      .from('organizations')
      .select('id, display_name')
      .ilike('legal_name', data.lembaga)
      .limit(1),
    data.stbpn
      ? client
          .from('legal_registrations')
          .select('organization_id, registration_number')
          .eq('registration_type', 'stbpn')
          .eq('registration_number', data.stbpn)
          .limit(1)
      : Promise.resolve({ data: null }),
  ]);

  if (!duplicateHint && (orgDupRes.data?.length || stbpnDupRes.data?.length)) {
    duplicateHint = `Terdapat pengajuan atau lembaga terdaftar serupa di basis data. Sekretariat akan melakukan rekonsiliasi.`;
  }

  const { data: orgRow, error: orgError } = await client
    .from('organizations')
    .insert({
      legal_name: data.lembaga,
      display_name: data.lembaga,
      organization_type: data.organizationType,
      verification_status: 'submitted',
      province: data.province,
      city: data.city,
      website: data.website,
      official_email: data.email,
      official_phone: data.hp,
      public_consent: data.publicConsent,
      data_source: 'web_form',
      description: data.stbpn ? `STBPN: ${data.stbpn}` : null,
    })
    .select('id')
    .single();

  if (orgError || !orgRow) {
    throw orgError ?? new Error('Failed to create organization in Supabase');
  }

  const organizationId = String(orgRow.id);

  const { data: contactRow } = await client
    .from('contacts')
    .insert({
      organization_id: organizationId,
      full_name: data.ketua,
      position: 'Ketua / Pimpinan Lembaga',
      email: data.email,
      phone: data.hp,
      is_primary: true,
      is_authorized_signatory: true,
    })
    .select('id')
    .single();

  if (data.stbpn && !stbpnDupRes.data?.length) {
    await client.from('legal_registrations').insert({
      organization_id: organizationId,
      registration_type: 'stbpn',
      registration_number: data.stbpn,
      issued_by: 'Badan Wakaf Indonesia',
      verification_status: 'submitted',
    });
  }

  const { data: appRow, error: appError } = await client
    .from('membership_applications')
    .insert({
      organization_id: organizationId,
      requested_tier_id: tierId,
      submitted_by_contact_id: contactRow?.id ?? null,
      status: 'submitted',
      submitted_at: nowIso,
      review_notes: `Ref: ${referenceCode}`,
    })
    .select('id')
    .single();

  if (appError || !appRow) {
    throw appError ?? new Error('Failed to create membership application in Supabase');
  }

  const applicationId = String(appRow.id);

  await client.from('audit_logs').insert({
    organization_id: organizationId,
    action: 'application_submitted',
    entity_type: 'membership_application',
    entity_id: applicationId,
    after_data: {
      reference_code: referenceCode,
      actor_email: data.email,
      actor_role: 'applicant',
      tier_code: data.tier.code,
      tier_name: data.tier.name,
      stbpn_number: data.stbpn,
      leader_name: data.ketua,
      duplicate_hint: duplicateHint,
      notes: `Pengajuan keanggotaan ${data.tier.name} diterima melalui formulir web`,
    },
  });

  return {
    ok: true,
    status: 201,
    referenceCode,
    applicationId,
    organizationId,
    storageBackend: 'supabase',
    duplicateHint,
    waConfirmUrl: buildWaConfirmUrl(
      {
        lembaga: data.lembaga,
        ketua: data.ketua,
        wilayah: data.wilayahDisplay,
        stbpn: data.stbpn,
        hp: data.hp,
        email: data.email,
        jenis: data.tier.name,
      },
      referenceCode,
    ),
  };
}

export async function submitMembershipApplication(
  payload: ApplicationSubmissionInput,
): Promise<ApplicationSubmissionResult> {
  const validated = validateApplicationInput(payload);
  if (!('data' in validated)) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_ERROR',
      error: validated.error,
      fieldErrors: validated.fieldErrors,
    };
  }

  const { data } = validated;
  const fallbackWaUrl = buildWaConfirmUrl({
    lembaga: data.lembaga,
    ketua: data.ketua,
    wilayah: data.wilayahDisplay,
    stbpn: data.stbpn,
    hp: data.hp,
    email: data.email,
    jenis: data.tier.name,
  });

  const storage = await resolveRuntimeStorage();
  if (storage.writeBackend === 'none') {
    return {
      ok: false,
      status: 503,
      code: 'NO_STORAGE_BINDING',
      error:
        'Layanan penyimpanan basis data sedang tidak aktif. Silakan lanjutkan konfirmasi pendaftaran melalui WhatsApp Sekretariat FWP.',
      waConfirmUrl: fallbackWaUrl,
    };
  }

  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      return await submitToSupabase(client, data);
    } catch (err) {
      if (storage.db) {
        try {
          return await submitToD1(storage.db, data);
        } catch {
          // fall through to 503 fallback
        }
      }
      const message = err instanceof Error ? err.message : 'Gagal menyimpan pengajuan ke Supabase.';
      return {
        ok: false,
        status: 503,
        code: 'STORAGE_ERROR',
        error: `${message} Silakan lanjutkan konfirmasi via WhatsApp Sekretariat.`,
        waConfirmUrl: fallbackWaUrl,
      };
    }
  }

  if (storage.db) {
    try {
      return await submitToD1(storage.db, data);
    } catch {
      return {
        ok: false,
        status: 503,
        code: 'STORAGE_ERROR',
        error:
          'Terjadi kendala saat menyimpan pengajuan ke database. Silakan lanjutkan konfirmasi via WhatsApp Sekretariat.',
        waConfirmUrl: fallbackWaUrl,
      };
    }
  }

  return {
    ok: false,
    status: 503,
    code: 'NO_STORAGE_BINDING',
    error:
      'Layanan penyimpanan basis data belum terkonfigurasi. Silakan lanjutkan konfirmasi via WhatsApp Sekretariat.',
    waConfirmUrl: fallbackWaUrl,
  };
}

function mapD1ApplicationRow(row: Record<string, unknown>): AdminApplicationRecord {
  return {
    id: String(row.id ?? ''),
    referenceCode: String(row.reference_code ?? ''),
    organizationId: String(row.organization_id ?? ''),
    slug: String(row.slug ?? ''),
    legalName: String(row.legal_name ?? ''),
    displayName: String(row.display_name ?? ''),
    organizationType: String(row.organization_type ?? 'nazhir'),
    verificationStatus: String(row.verification_status ?? 'unverified'),
    stbpnNumber: row.stbpn_number ? String(row.stbpn_number) : null,
    province: row.province ? String(row.province) : null,
    city: row.city ? String(row.city) : null,
    website: row.website ? String(row.website) : null,
    officialEmail: row.official_email ? String(row.official_email) : null,
    officialPhone: row.official_phone ? String(row.official_phone) : null,
    leaderName: row.leader_name ? String(row.leader_name) : null,
    publicConsent: Number(row.public_consent ?? 0) === 1,
    dataSource: String(row.data_source ?? 'web_form'),
    tierCode: String(row.tier_code ?? 'silver'),
    tierName: String(row.tier_name ?? 'Anggota Biasa (Silver)'),
    status: String(row.status ?? 'submitted') as ApplicationStatus,
    reviewerEmail: row.reviewer_email ? String(row.reviewer_email) : null,
    reviewNotes: row.review_notes ? String(row.review_notes) : null,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    decidedAt: row.decided_at ? String(row.decided_at) : null,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    memberNumber: row.member_number ? String(row.member_number) : null,
    membershipStatus: row.membership_status
      ? (String(row.membership_status) as MembershipStatus)
      : null,
    validFrom: row.valid_from ? String(row.valid_from) : null,
    validUntil: row.valid_until ? String(row.valid_until) : null,
  };
}

function filterApplicationsInMemory(
  rows: AdminApplicationRecord[],
  filters?: { status?: string; region?: string; q?: string },
): AdminApplicationRecord[] {
  const statusFilter = cleanString(filters?.status).toLowerCase();
  const regionFilter = cleanString(filters?.region).toLowerCase();
  const queryFilter = cleanString(filters?.q).toLowerCase();

  return rows.filter((row) => {
    if (statusFilter && statusFilter !== 'semua' && statusFilter !== 'all') {
      if (statusFilter === 'suspended') {
        if (row.verificationStatus !== 'suspended' && row.membershipStatus !== 'suspended') {
          return false;
        }
      } else if (row.status.toLowerCase() !== statusFilter) {
        return false;
      }
    }
    if (regionFilter && regionFilter !== 'semua' && regionFilter !== 'all') {
      if ((row.province ?? 'Lainnya').toLowerCase() !== regionFilter) {
        return false;
      }
    }
    if (queryFilter) {
      const haystack = [
        row.referenceCode,
        row.legalName,
        row.displayName,
        row.stbpnNumber ?? '',
        row.province ?? '',
        row.city ?? '',
        row.officialEmail ?? '',
        row.leaderName ?? '',
        row.memberNumber ?? '',
        row.tierName,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(queryFilter)) return false;
    }
    return true;
  });
}

async function listApplicationsFromD1(
  db: D1Database,
  filters?: { status?: string; region?: string; q?: string },
): Promise<AdminApplicationRecord[]> {
  await ensureMemberRegistryTables(db);
  const { results } = await db
    .prepare(
      `SELECT
         a.id,
         a.reference_code,
         a.organization_id,
         a.tier_code,
         a.tier_name,
         a.status,
         a.reviewer_email,
         a.review_notes,
         a.submitted_at,
         a.decided_at,
         a.created_at,
         a.updated_at,
         o.slug,
         o.legal_name,
         o.display_name,
         o.organization_type,
         o.verification_status,
         o.stbpn_number,
         o.province,
         o.city,
         o.website,
         o.official_email,
         o.official_phone,
         o.leader_name,
         o.public_consent,
         o.data_source,
         m.member_number,
         m.status AS membership_status,
         m.valid_from,
         m.valid_until
       FROM fwp_membership_applications a
       INNER JOIN fwp_organizations o ON o.id = a.organization_id
       LEFT JOIN fwp_memberships m ON m.organization_id = o.id
       ORDER BY COALESCE(a.submitted_at, a.created_at) DESC`,
    )
    .all<Record<string, unknown>>();

  return filterApplicationsInMemory((results ?? []).map(mapD1ApplicationRow), filters);
}

async function listApplicationsFromSupabase(
  client: SupabaseClient,
  filters?: { status?: string; region?: string; q?: string },
): Promise<AdminApplicationRecord[]> {
  const { data: apps, error } = await client
    .from('membership_applications')
    .select(
      `
      id,
      organization_id,
      status,
      review_notes,
      submitted_at,
      decided_at,
      created_at,
      updated_at,
      organizations (
        id,
        legal_name,
        display_name,
        organization_type,
        verification_status,
        province,
        city,
        website,
        official_email,
        official_phone,
        public_consent,
        data_source
      ),
      membership_tiers (
        code,
        name
      ),
      contacts (
        full_name
      )
    `,
    )
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(apps)) {
    throw error ?? new Error('Failed to load Supabase applications');
  }

  const orgIds = [...new Set(apps.map((a) => String(a.organization_id)))];
  const [stbpnRes, membershipsRes] = orgIds.length
    ? await Promise.all([
        client
          .from('legal_registrations')
          .select('organization_id, registration_number')
          .in('organization_id', orgIds)
          .eq('registration_type', 'stbpn'),
        client
          .from('memberships')
          .select('organization_id, member_number, status, started_at, expires_at')
          .in('organization_id', orgIds),
      ])
    : [{ data: [] }, { data: [] }];

  const stbpnByOrg = new Map<string, string>();
  for (const row of stbpnRes.data ?? []) {
    stbpnByOrg.set(String(row.organization_id), String(row.registration_number));
  }

  const membershipByOrg = new Map<string, Record<string, unknown>>();
  for (const row of membershipsRes.data ?? []) {
    membershipByOrg.set(String(row.organization_id), row as Record<string, unknown>);
  }

  const mapped: AdminApplicationRecord[] = apps.map((raw) => {
    const org = (raw.organizations ?? {}) as Record<string, unknown>;
    const tier = (raw.membership_tiers ?? {}) as Record<string, unknown>;
    const contact = (raw.contacts ?? {}) as Record<string, unknown>;
    const orgId = String(raw.organization_id ?? '');
    const membership = membershipByOrg.get(orgId);
    const displayName = String(org.display_name ?? org.legal_name ?? '');
    const notes = raw.review_notes ? String(raw.review_notes) : null;

    return {
      id: String(raw.id),
      referenceCode: parseReferenceCodeFromNotes(notes, String(raw.id)),
      organizationId: orgId,
      slug: toMemberSlug(displayName),
      legalName: String(org.legal_name ?? displayName),
      displayName,
      organizationType: String(org.organization_type ?? 'nazhir'),
      verificationStatus: String(org.verification_status ?? 'unverified'),
      stbpnNumber: stbpnByOrg.get(orgId) ?? null,
      province: org.province ? String(org.province) : null,
      city: org.city ? String(org.city) : null,
      website: org.website ? String(org.website) : null,
      officialEmail: org.official_email ? String(org.official_email) : null,
      officialPhone: org.official_phone ? String(org.official_phone) : null,
      leaderName: contact.full_name ? String(contact.full_name) : null,
      publicConsent: Boolean(org.public_consent),
      dataSource: String(org.data_source ?? 'web_form'),
      tierCode: String(tier.code ?? 'silver'),
      tierName: String(tier.name ?? 'Anggota Biasa (Silver)'),
      status: String(raw.status ?? 'submitted') as ApplicationStatus,
      reviewerEmail: null,
      reviewNotes: notes,
      submittedAt: raw.submitted_at ? String(raw.submitted_at) : null,
      decidedAt: raw.decided_at ? String(raw.decided_at) : null,
      createdAt: String(raw.created_at ?? ''),
      updatedAt: String(raw.updated_at ?? ''),
      memberNumber: membership?.member_number ? String(membership.member_number) : null,
      membershipStatus: membership?.status
        ? (String(membership.status) as MembershipStatus)
        : null,
      validFrom: membership?.started_at ? String(membership.started_at) : null,
      validUntil: membership?.expires_at ? String(membership.expires_at) : null,
    };
  });

  return filterApplicationsInMemory(mapped, filters);
}

export async function listApplications(filters?: {
  status?: string;
  region?: string;
  q?: string;
}): Promise<{ applications: AdminApplicationRecord[]; storageBackend: StorageBackend }> {
  const storage = await resolveRuntimeStorage();
  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      const applications = await listApplicationsFromSupabase(client, filters);
      return { applications, storageBackend: 'supabase' };
    } catch {
      if (storage.db) {
        const applications = await listApplicationsFromD1(storage.db, filters);
        return { applications, storageBackend: 'd1' };
      }
      return { applications: [], storageBackend: 'none' };
    }
  }

  if (storage.db) {
    const applications = await listApplicationsFromD1(storage.db, filters);
    return { applications, storageBackend: 'd1' };
  }

  return { applications: [], storageBackend: 'none' };
}

export async function listOrganizations(filters?: {
  region?: string;
  q?: string;
}): Promise<{ organizations: AdminOrganizationRecord[]; storageBackend: StorageBackend }> {
  const storage = await resolveRuntimeStorage();
  const regionFilter = cleanString(filters?.region).toLowerCase();
  const queryFilter = cleanString(filters?.q).toLowerCase();

  const filterRows = (rows: AdminOrganizationRecord[]) =>
    rows.filter((row) => {
      if (regionFilter && regionFilter !== 'semua' && regionFilter !== 'all') {
        if ((row.province ?? 'Lainnya').toLowerCase() !== regionFilter) return false;
      }
      if (queryFilter) {
        const haystack = [
          row.legalName,
          row.displayName,
          row.stbpnNumber ?? '',
          row.province ?? '',
          row.city ?? '',
          row.memberNumber ?? '',
          row.officialEmail ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(queryFilter)) return false;
      }
      return true;
    });

  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      const { data: orgs, error } = await client
        .from('organizations')
        .select('*')
        .order('created_at', { ascending: false });
      if (error || !Array.isArray(orgs)) throw error;

      const orgIds = orgs.map((o) => String(o.id));
      const [stbpnRes, memRes] = orgIds.length
        ? await Promise.all([
            client
              .from('legal_registrations')
              .select('organization_id, registration_number')
              .in('organization_id', orgIds)
              .eq('registration_type', 'stbpn'),
            client
              .from('memberships')
              .select('organization_id, member_number, status, started_at, expires_at, membership_tiers(code, name)')
              .in('organization_id', orgIds),
          ])
        : [{ data: [] }, { data: [] }];

      const stbpnMap = new Map<string, string>();
      for (const r of stbpnRes.data ?? []) {
        stbpnMap.set(String(r.organization_id), String(r.registration_number));
      }
      const memMap = new Map<string, Record<string, unknown>>();
      for (const m of memRes.data ?? []) {
        memMap.set(String(m.organization_id), m as Record<string, unknown>);
      }

      const mapped: AdminOrganizationRecord[] = orgs.map((o) => {
        const id = String(o.id);
        const m = memMap.get(id);
        const t = (m?.membership_tiers ?? {}) as Record<string, unknown>;
        const displayName = String(o.display_name ?? o.legal_name ?? '');
        return {
          id,
          slug: toMemberSlug(displayName),
          legalName: String(o.legal_name ?? displayName),
          displayName,
          organizationType: String(o.organization_type ?? 'nazhir'),
          verificationStatus: String(o.verification_status ?? 'unverified'),
          stbpnNumber: stbpnMap.get(id) ?? null,
          province: o.province ? String(o.province) : null,
          city: o.city ? String(o.city) : null,
          website: o.website ? String(o.website) : null,
          officialEmail: o.official_email ? String(o.official_email) : null,
          officialPhone: o.official_phone ? String(o.official_phone) : null,
          leaderName: null,
          publicConsent: Boolean(o.public_consent),
          dataSource: String(o.data_source ?? 'web_form'),
          memberNumber: m?.member_number ? String(m.member_number) : null,
          tierCode: t.code ? String(t.code) : null,
          tierName: t.name ? String(t.name) : null,
          membershipStatus: m?.status ? String(m.status) : null,
          validFrom: m?.started_at ? String(m.started_at) : null,
          validUntil: m?.expires_at ? String(m.expires_at) : null,
          createdAt: String(o.created_at ?? ''),
          updatedAt: String(o.updated_at ?? ''),
        };
      });

      return { organizations: filterRows(mapped), storageBackend: 'supabase' };
    } catch {
      if (!storage.db) return { organizations: [], storageBackend: 'none' };
    }
  }

  if (storage.db) {
    await ensureMemberRegistryTables(storage.db);
    const { results } = await storage.db
      .prepare(
        `SELECT
           o.*,
           m.member_number,
           m.tier_code,
           m.tier_name,
           m.status AS membership_status,
           m.valid_from,
           m.valid_until
         FROM fwp_organizations o
         LEFT JOIN fwp_memberships m ON m.organization_id = o.id
         ORDER BY o.updated_at DESC`,
      )
      .all<Record<string, unknown>>();

    const mapped: AdminOrganizationRecord[] = (results ?? []).map((row) => ({
      id: String(row.id ?? ''),
      slug: String(row.slug ?? ''),
      legalName: String(row.legal_name ?? ''),
      displayName: String(row.display_name ?? ''),
      organizationType: String(row.organization_type ?? 'nazhir'),
      verificationStatus: String(row.verification_status ?? 'unverified'),
      stbpnNumber: row.stbpn_number ? String(row.stbpn_number) : null,
      province: row.province ? String(row.province) : null,
      city: row.city ? String(row.city) : null,
      website: row.website ? String(row.website) : null,
      officialEmail: row.official_email ? String(row.official_email) : null,
      officialPhone: row.official_phone ? String(row.official_phone) : null,
      leaderName: row.leader_name ? String(row.leader_name) : null,
      publicConsent: Number(row.public_consent ?? 0) === 1,
      dataSource: String(row.data_source ?? 'web_form'),
      memberNumber: row.member_number ? String(row.member_number) : null,
      tierCode: row.tier_code ? String(row.tier_code) : null,
      tierName: row.tier_name ? String(row.tier_name) : null,
      membershipStatus: row.membership_status ? String(row.membership_status) : null,
      validFrom: row.valid_from ? String(row.valid_from) : null,
      validUntil: row.valid_until ? String(row.valid_until) : null,
      createdAt: String(row.created_at ?? ''),
      updatedAt: String(row.updated_at ?? ''),
    }));

    return { organizations: filterRows(mapped), storageBackend: 'd1' };
  }

  return { organizations: [], storageBackend: 'none' };
}

async function generateNextMemberNumberD1(db: D1Database, year: number): Promise<string> {
  const prefix = `FWP-${year}-`;
  const { results } = await db
    .prepare(`SELECT member_number FROM fwp_memberships WHERE member_number LIKE ?`)
    .bind(`${prefix}%`)
    .all<{ member_number: string }>();

  let maxSeq = 0;
  for (const row of results ?? []) {
    const suffix = String(row.member_number ?? '').slice(prefix.length);
    const num = Number.parseInt(suffix, 10);
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

async function generateNextMemberNumberSupabase(
  client: SupabaseClient,
  year: number,
): Promise<string> {
  const prefix = `FWP-${year}-`;
  const { data } = await client
    .from('memberships')
    .select('member_number')
    .like('member_number', `${prefix}%`);

  let maxSeq = 0;
  for (const row of data ?? []) {
    const suffix = String(row.member_number ?? '').slice(prefix.length);
    const num = Number.parseInt(suffix, 10);
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export async function reviewApplication(
  id: string,
  actor: AdminActor,
  decision: {
    status: ReviewActionStatus;
    reviewNotes?: string;
    publicConsent?: boolean;
  },
): Promise<ReviewDecisionResult> {
  const targetId = cleanString(id);
  const nextStatus = cleanString(decision.status) as ReviewActionStatus;
  const reviewNotes = cleanString(decision.reviewNotes);

  if (!targetId) {
    return { ok: false, status: 400, error: 'ID pengajuan wajib disertakan.' };
  }
  if (!VALID_REVIEW_STATUSES.has(nextStatus)) {
    return { ok: false, status: 400, error: `Status review "${nextStatus}" tidak valid.` };
  }
  if (NOTES_REQUIRED_STATUSES.has(nextStatus) && !reviewNotes) {
    return {
      ok: false,
      status: 400,
      error: `Catatan review wajib diisi untuk status "${nextStatus}".`,
    };
  }

  const actorEmail = cleanString(actor.email) || 'sekretariat@fwp.or.id';
  const actorRole = formatRoleLabel(actor.role);
  const storage = await resolveRuntimeStorage();

  if (storage.writeBackend === 'none') {
    return {
      ok: false,
      status: 503,
      error: 'Penyimpanan registry belum terkonfigurasi.',
    };
  }

  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      const { data: app, error: appFindErr } = await client
        .from('membership_applications')
        .select('*, organizations(*), membership_tiers(*)')
        .eq('id', targetId)
        .single();

      if (appFindErr || !app) {
        return { ok: false, status: 404, error: 'Pengajuan tidak ditemukan.' };
      }

      const org = (app.organizations ?? {}) as Record<string, unknown>;
      const tier = (app.membership_tiers ?? {}) as Record<string, unknown>;
      const orgId = String(app.organization_id);
      const now = new Date();
      const nowIso = now.toISOString();

      const { data: existingMembership } = await client
        .from('memberships')
        .select('*')
        .eq('organization_id', orgId)
        .maybeSingle();

      const beforeSnapshot = {
        applicationStatus: app.status,
        verificationStatus: org.verification_status,
        publicConsent: org.public_consent,
        memberNumber: existingMembership?.member_number ?? null,
        membershipStatus: existingMembership?.status ?? null,
      };

      const persistedAppStatus = nextStatus === 'suspended' ? String(app.status) : nextStatus;
      let nextVerificationStatus = String(org.verification_status ?? 'under_review');
      let nextPublicConsent =
        decision.publicConsent !== undefined ? decision.publicConsent : Boolean(org.public_consent);
      let memberNumber: string | null = existingMembership?.member_number
        ? String(existingMembership.member_number)
        : null;
      let membershipStatus: string | null = existingMembership?.status
        ? String(existingMembership.status)
        : null;
      let decidedAt = app.decided_at ? String(app.decided_at) : null;

      if (nextStatus === 'under_review' || nextStatus === 'documents_incomplete') {
        nextVerificationStatus = 'under_review';
      } else if (nextStatus === 'withdrawn') {
        nextVerificationStatus = 'unverified';
      } else if (nextStatus === 'rejected') {
        nextVerificationStatus = 'rejected';
        nextPublicConsent = false;
        decidedAt = nowIso;
      } else if (nextStatus === 'suspended') {
        nextVerificationStatus = 'suspended';
        nextPublicConsent = false;
        membershipStatus = existingMembership ? 'suspended' : null;
        if (existingMembership) {
          await client
            .from('memberships')
            .update({ status: 'suspended', notes: reviewNotes, ended_at: nowIso })
            .eq('id', existingMembership.id);
        }
      } else if (nextStatus === 'approved') {
        nextVerificationStatus = 'verified';
        decidedAt = nowIso;
        const { validFrom, validUntil } = computeOneYearValidity(now);
        if (existingMembership) {
          memberNumber = String(existingMembership.member_number);
          membershipStatus = 'active';
          await client
            .from('memberships')
            .update({
              status: 'active',
              started_at: validFrom,
              expires_at: validUntil,
              approved_at: nowIso,
              notes: reviewNotes,
            })
            .eq('id', existingMembership.id);
        } else {
          memberNumber = await generateNextMemberNumberSupabase(client, now.getUTCFullYear());
          membershipStatus = 'active';
          await client.from('memberships').insert({
            organization_id: orgId,
            application_id: targetId,
            tier_id: app.requested_tier_id,
            member_number: memberNumber,
            status: 'active',
            started_at: validFrom,
            expires_at: validUntil,
            approved_at: nowIso,
            notes: reviewNotes,
          });
        }
      }

      const preservedRef = parseReferenceCodeFromNotes(
        app.review_notes ? String(app.review_notes) : null,
        targetId,
      );
      const updatedNotes = reviewNotes
        ? `${reviewNotes} [Ref: ${preservedRef}]`
        : app.review_notes;

      await Promise.all([
        client
          .from('membership_applications')
          .update({
            status: persistedAppStatus,
            review_notes: updatedNotes,
            decided_at: decidedAt,
          })
          .eq('id', targetId),
        client
          .from('organizations')
          .update({
            verification_status: nextVerificationStatus,
            public_consent: nextPublicConsent,
          })
          .eq('id', orgId),
      ]);

      const afterSnapshot = {
        applicationStatus: persistedAppStatus,
        verificationStatus: nextVerificationStatus,
        publicConsent: nextPublicConsent,
        memberNumber,
        membershipStatus,
        tierCode: tier.code ?? null,
      };

      await client.from('audit_logs').insert({
        organization_id: orgId,
        action: nextStatus === 'suspended' ? 'membership_suspended' : `application_${nextStatus}`,
        entity_type: 'membership_application',
        entity_id: targetId,
        before_data: beforeSnapshot,
        after_data: {
          ...afterSnapshot,
          actor_email: actorEmail,
          actor_role: actorRole,
          notes: reviewNotes,
        },
      });

      const applications = await listApplicationsFromSupabase(client);
      const refreshed = applications.find((item) => item.id === targetId);
      return {
        ok: true,
        status: 200,
        application: refreshed,
        memberNumber,
        storageBackend: 'supabase',
      };
    } catch (err) {
      if (!storage.db) {
        return {
          ok: false,
          status: 500,
          error: err instanceof Error ? err.message : 'Gagal memperbarui review di Supabase.',
        };
      }
    }
  }

  if (storage.db) {
    await ensureMemberRegistryTables(storage.db);
    const existingRow = await storage.db
      .prepare(
        `SELECT
           a.*,
           o.slug, o.legal_name, o.display_name, o.organization_type,
           o.verification_status, o.stbpn_number, o.province, o.city,
           o.website, o.official_email, o.official_phone, o.leader_name,
           o.public_consent, o.data_source,
           m.id AS membership_id, m.member_number, m.status AS membership_status,
           m.valid_from, m.valid_until
         FROM fwp_membership_applications a
         INNER JOIN fwp_organizations o ON o.id = a.organization_id
         LEFT JOIN fwp_memberships m ON m.organization_id = o.id
         WHERE a.id = ? OR a.reference_code = ?
         LIMIT 1`,
      )
      .bind(targetId, targetId)
      .first<Record<string, unknown>>();

    if (!existingRow) {
      return { ok: false, status: 404, error: 'Pengajuan tidak ditemukan.' };
    }

    const appId = String(existingRow.id);
    const orgId = String(existingRow.organization_id);
    const now = new Date();
    const nowIso = now.toISOString();

    const beforeSnapshot = {
      applicationStatus: existingRow.status,
      verificationStatus: existingRow.verification_status,
      publicConsent: Number(existingRow.public_consent ?? 0) === 1,
      memberNumber: existingRow.member_number ?? null,
      membershipStatus: existingRow.membership_status ?? null,
      reviewNotes: existingRow.review_notes ?? null,
    };

    const persistedAppStatus =
      nextStatus === 'suspended' ? String(existingRow.status) : nextStatus;
    let nextVerificationStatus = String(existingRow.verification_status ?? 'under_review');
    let nextPublicConsent =
      decision.publicConsent !== undefined
        ? decision.publicConsent
        : Number(existingRow.public_consent ?? 0) === 1;
    let decidedAt = existingRow.decided_at ? String(existingRow.decided_at) : null;
    let memberNumber: string | null = existingRow.member_number
      ? String(existingRow.member_number)
      : null;
    let membershipStatus: string | null = existingRow.membership_status
      ? String(existingRow.membership_status)
      : null;

    const batch: D1PreparedStatement[] = [];

    if (nextStatus === 'under_review' || nextStatus === 'documents_incomplete') {
      nextVerificationStatus = 'under_review';
    } else if (nextStatus === 'withdrawn') {
      nextVerificationStatus = 'unverified';
    } else if (nextStatus === 'rejected') {
      nextVerificationStatus = 'rejected';
      nextPublicConsent = false;
      decidedAt = nowIso;
    } else if (nextStatus === 'suspended') {
      nextVerificationStatus = 'suspended';
      nextPublicConsent = false;
      if (existingRow.membership_id) {
        membershipStatus = 'suspended';
        batch.push(
          storage.db
            .prepare(
              `UPDATE fwp_memberships SET status = 'suspended', updated_at = ? WHERE id = ?`,
            )
            .bind(nowIso, String(existingRow.membership_id)),
        );
      }
    } else if (nextStatus === 'approved') {
      nextVerificationStatus = 'verified';
      decidedAt = nowIso;
      const { validFrom, validUntil } = computeOneYearValidity(now);
      membershipStatus = 'active';

      if (existingRow.membership_id && existingRow.member_number) {
        memberNumber = String(existingRow.member_number);
        batch.push(
          storage.db
            .prepare(
              `UPDATE fwp_memberships
               SET tier_code = ?, tier_name = ?, status = 'active',
                   valid_from = ?, valid_until = ?, activated_by = ?, updated_at = ?
               WHERE id = ?`,
            )
            .bind(
              String(existingRow.tier_code),
              String(existingRow.tier_name),
              validFrom,
              validUntil,
              actorEmail,
              nowIso,
              String(existingRow.membership_id),
            ),
        );
      } else {
        memberNumber = await generateNextMemberNumberD1(storage.db, now.getUTCFullYear());
        batch.push(
          storage.db
            .prepare(
              `INSERT INTO fwp_memberships (
                id, organization_id, member_number, tier_code, tier_name,
                status, valid_from, valid_until, activated_by, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
            )
            .bind(
              crypto.randomUUID(),
              orgId,
              memberNumber,
              String(existingRow.tier_code),
              String(existingRow.tier_name),
              validFrom,
              validUntil,
              actorEmail,
              nowIso,
              nowIso,
            ),
        );
      }
    }

    batch.unshift(
      storage.db
        .prepare(
          `UPDATE fwp_membership_applications
           SET status = ?, reviewer_email = ?, review_notes = ?, decided_at = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(
          persistedAppStatus,
          actorEmail,
          reviewNotes || (existingRow.review_notes ? String(existingRow.review_notes) : null),
          decidedAt,
          nowIso,
          appId,
        ),
      storage.db
        .prepare(
          `UPDATE fwp_organizations
           SET verification_status = ?, public_consent = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(nextVerificationStatus, nextPublicConsent ? 1 : 0, nowIso, orgId),
    );

    const afterSnapshot = {
      applicationStatus: persistedAppStatus,
      verificationStatus: nextVerificationStatus,
      publicConsent: nextPublicConsent,
      memberNumber,
      membershipStatus,
      reviewNotes: reviewNotes || null,
    };

    batch.push(
      storage.db
        .prepare(
          `INSERT INTO fwp_audit_logs (
            id, actor_email, actor_role, action, entity_type, entity_id,
            before_json, after_json, notes, created_at
          ) VALUES (?, ?, ?, ?, 'membership_application', ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          actorEmail,
          actorRole,
          nextStatus === 'suspended' ? 'membership_suspended' : `application_${nextStatus}`,
          appId,
          JSON.stringify(beforeSnapshot),
          JSON.stringify(afterSnapshot),
          reviewNotes || `Status diperbarui ke ${nextStatus}`,
          nowIso,
        ),
    );

    await storage.db.batch(batch);

    const refreshedRows = await listApplicationsFromD1(storage.db);
    const refreshed = refreshedRows.find((item) => item.id === appId);

    return {
      ok: true,
      status: 200,
      application: refreshed,
      memberNumber,
      storageBackend: 'd1',
    };
  }

  return { ok: false, status: 503, error: 'Penyimpanan registry tidak tersedia.' };
}

export async function toggleOrganizationConsent(
  orgId: string,
  actor: AdminActor,
  publicConsent: boolean,
  notes?: string,
): Promise<ConsentUpdateResult> {
  const targetOrgId = cleanString(orgId);
  if (!targetOrgId) {
    return { ok: false, status: 400, error: 'ID lembaga wajib disertakan.' };
  }

  const actorEmail = cleanString(actor.email) || 'sekretariat@fwp.or.id';
  const actorRole = formatRoleLabel(actor.role);
  const noteText =
    cleanString(notes) ||
    `Persetujuan publik direktori diubah menjadi ${publicConsent ? 'aktif' : 'privat'}`;
  const storage = await resolveRuntimeStorage();

  if (storage.writeBackend === 'none') {
    return { ok: false, status: 503, error: 'Penyimpanan registry belum terkonfigurasi.' };
  }

  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      const { data: org, error } = await client
        .from('organizations')
        .select('*')
        .eq('id', targetOrgId)
        .single();
      if (error || !org) {
        return { ok: false, status: 404, error: 'Lembaga tidak ditemukan.' };
      }

      const before = { publicConsent: Boolean(org.public_consent) };
      const { error: updErr } = await client
        .from('organizations')
        .update({ public_consent: Boolean(publicConsent) })
        .eq('id', targetOrgId);
      if (updErr) throw updErr;

      await client.from('audit_logs').insert({
        organization_id: targetOrgId,
        action: 'consent_updated',
        entity_type: 'organization',
        entity_id: targetOrgId,
        before_data: before,
        after_data: {
          publicConsent: Boolean(publicConsent),
          actor_email: actorEmail,
          actor_role: actorRole,
          notes: noteText,
        },
      });

      const { organizations } = await listOrganizations();
      return {
        ok: true,
        status: 200,
        organization: organizations.find((o) => o.id === targetOrgId),
        storageBackend: 'supabase',
      };
    } catch (err) {
      if (!storage.db) {
        return {
          ok: false,
          status: 500,
          error: err instanceof Error ? err.message : 'Gagal mengubah consent di Supabase.',
        };
      }
    }
  }

  if (storage.db) {
    await ensureMemberRegistryTables(storage.db);
    const existing = await storage.db
      .prepare(`SELECT id, public_consent, display_name FROM fwp_organizations WHERE id = ? LIMIT 1`)
      .bind(targetOrgId)
      .first<{ id: string; public_consent: number; display_name: string }>();

    if (!existing) {
      return { ok: false, status: 404, error: 'Lembaga tidak ditemukan.' };
    }

    const nowIso = new Date().toISOString();
    const before = { publicConsent: Number(existing.public_consent ?? 0) === 1 };
    const after = { publicConsent: Boolean(publicConsent) };

    await storage.db.batch([
      storage.db
        .prepare(`UPDATE fwp_organizations SET public_consent = ?, updated_at = ? WHERE id = ?`)
        .bind(publicConsent ? 1 : 0, nowIso, targetOrgId),
      storage.db
        .prepare(
          `INSERT INTO fwp_audit_logs (
            id, actor_email, actor_role, action, entity_type, entity_id,
            before_json, after_json, notes, created_at
          ) VALUES (?, ?, ?, 'consent_updated', 'organization', ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          actorEmail,
          actorRole,
          targetOrgId,
          JSON.stringify(before),
          JSON.stringify(after),
          noteText,
          nowIso,
        ),
    ]);

    const { organizations } = await listOrganizations();
    return {
      ok: true,
      status: 200,
      organization: organizations.find((o) => o.id === targetOrgId),
      storageBackend: 'd1',
    };
  }

  return { ok: false, status: 503, error: 'Penyimpanan registry tidak tersedia.' };
}

export async function getAuditLogs(limit = 100): Promise<{
  logs: AuditLogRecord[];
  storageBackend: StorageBackend;
}> {
  const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 500);
  const storage = await resolveRuntimeStorage();

  if (storage.writeBackend === 'supabase') {
    try {
      const client = createServerSupabaseClient(storage.supabaseUrl, storage.supabaseKey);
      const { data, error } = await client
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(safeLimit);
      if (error || !Array.isArray(data)) throw error;

      const logs: AuditLogRecord[] = data.map((row) => {
        const after = (row.after_data ?? {}) as Record<string, unknown>;
        return {
          id: String(row.id),
          actorEmail: typeof after.actor_email === 'string' ? after.actor_email : null,
          actorRole: typeof after.actor_role === 'string' ? after.actor_role : null,
          action: String(row.action ?? ''),
          entityType: String(row.entity_type ?? ''),
          entityId: String(row.entity_id ?? ''),
          beforeJson: row.before_data ? JSON.stringify(row.before_data) : null,
          afterJson: row.after_data ? JSON.stringify(row.after_data) : null,
          notes: typeof after.notes === 'string' ? after.notes : null,
          createdAt: String(row.created_at ?? ''),
        };
      });
      return { logs, storageBackend: 'supabase' };
    } catch {
      if (!storage.db) return { logs: [], storageBackend: 'none' };
    }
  }

  if (storage.db) {
    await ensureMemberRegistryTables(storage.db);
    const { results } = await storage.db
      .prepare(`SELECT * FROM fwp_audit_logs ORDER BY created_at DESC LIMIT ?`)
      .bind(safeLimit)
      .all<Record<string, unknown>>();

    const logs: AuditLogRecord[] = (results ?? []).map((row) => ({
      id: String(row.id ?? ''),
      actorEmail: row.actor_email ? String(row.actor_email) : null,
      actorRole: row.actor_role ? String(row.actor_role) : null,
      action: String(row.action ?? ''),
      entityType: String(row.entity_type ?? ''),
      entityId: String(row.entity_id ?? ''),
      beforeJson: row.before_json ? String(row.before_json) : null,
      afterJson: row.after_json ? String(row.after_json) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at ?? ''),
    }));

    return { logs, storageBackend: 'd1' };
  }

  return { logs: [], storageBackend: 'none' };
}

function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportApplicationsCsv(rows: AdminApplicationRecord[]): string {
  const headers = [
    'Kode Referensi',
    'Nomor Anggota',
    'Nama Lembaga',
    'Kategori',
    'No. STBPN',
    'Provinsi',
    'Kota',
    'Nama Pimpinan',
    'Email Resmi',
    'No. HP PIC',
    'Website',
    'Status Pengajuan',
    'Status Verifikasi',
    'Status Keanggotaan',
    'Consent Publik',
    'Berlaku Mulai',
    'Berlaku Hingga',
    'Reviewer',
    'Catatan Review',
    'Tanggal Pengajuan',
    'Tanggal Keputusan',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const row of rows) {
    lines.push(
      [
        row.referenceCode,
        row.memberNumber ?? '',
        row.legalName,
        row.tierName,
        row.stbpnNumber ?? '',
        row.province ?? '',
        row.city ?? '',
        row.leaderName ?? '',
        row.officialEmail ?? '',
        row.officialPhone ?? '',
        row.website ?? '',
        row.status,
        row.verificationStatus,
        row.membershipStatus ?? '',
        row.publicConsent ? 'Ya' : 'Tidak',
        row.validFrom ?? '',
        row.validUntil ?? '',
        row.reviewerEmail ?? '',
        row.reviewNotes ?? '',
        row.submittedAt ?? row.createdAt,
        row.decidedAt ?? '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function exportOrganizationsCsv(rows: AdminOrganizationRecord[]): string {
  const headers = [
    'ID Lembaga',
    'Nomor Anggota',
    'Nama Legal',
    'Nama Publik',
    'Tipe Lembaga',
    'No. STBPN',
    'Provinsi',
    'Kota',
    'Website',
    'Email Resmi',
    'No. HP PIC',
    'Nama Pimpinan',
    'Status Verifikasi',
    'Status Keanggotaan',
    'Kategori',
    'Consent Publik',
    'Sumber Data',
    'Berlaku Mulai',
    'Berlaku Hingga',
  ];

  const lines = [headers.map(sanitizeCsvCell).join(',')];

  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.memberNumber ?? '',
        row.legalName,
        row.displayName,
        row.organizationType,
        row.stbpnNumber ?? '',
        row.province ?? '',
        row.city ?? '',
        row.website ?? '',
        row.officialEmail ?? '',
        row.officialPhone ?? '',
        row.leaderName ?? '',
        row.verificationStatus,
        row.membershipStatus ?? '',
        row.tierName ?? '',
        row.publicConsent ? 'Ya' : 'Tidak',
        row.dataSource,
        row.validFrom ?? '',
        row.validUntil ?? '',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
