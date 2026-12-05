export const PARTNER_TYPES = [
  'Korporasi / BUMN',
  'Lembaga Keuangan Syariah',
  'Lembaga Nazhir / Filantropi',
  'Perguruan Tinggi / Lembaga Riset',
  'Pemerintah / Regulator',
  'Media / Komunitas',
] as const;

export const COLLABORATION_MODELS = [
  'Co-funding Prospektus',
  'CSR & Pembiayaan Syariah',
  'Riset & Inkubasi Nazhir',
  'Kemitraan Forum / Event',
] as const;

export const ALLOWED_ANALYTICS_EVENTS = [
  'cta_click',
  'form_start',
  'form_submit',
  'outbound_click',
] as const;

export type AnalyticsEventName = (typeof ALLOWED_ANALYTICS_EVENTS)[number];

export interface PartnershipInquiryInput {
  organizationName?: unknown;
  partnerType?: unknown;
  picName?: unknown;
  picRole?: unknown;
  email?: unknown;
  phone?: unknown;
  collaborationModel?: unknown;
  projectInterest?: unknown;
  summary?: unknown;
  consent?: unknown;
  websiteUrl?: unknown;
}

export interface ValidatedPartnershipInquiry {
  organizationName: string;
  partnerType: string;
  picName: string;
  picRole: string;
  email: string;
  phone: string;
  collaborationModel: string;
  projectInterest: string;
  summary: string;
}

export interface PartnershipSubmitResult {
  ok: boolean;
  status: number;
  referenceCode?: string;
  waConfirmUrl?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  code?: string;
}

export interface AnalyticsEventInput {
  event?: unknown;
  eventName?: unknown;
  event_name?: unknown;
  pagePath?: unknown;
  page_path?: unknown;
  path?: unknown;
  targetHref?: unknown;
  target_href?: unknown;
  href?: unknown;
  target?: unknown;
  label?: unknown;
  eventLabel?: unknown;
}

const FWP_WHATSAPP_NUMBER = '6281389667055';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_SUBSTRING_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

const INQUIRY_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS fwp_partnership_inquiries (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_partnership_inquiries_status_created
    ON fwp_partnership_inquiries (status, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_partnership_inquiries_created
    ON fwp_partnership_inquiries (created_at DESC)`,
];

const ANALYTICS_DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS fwp_analytics_events (
    id TEXT PRIMARY KEY,
    event_name TEXT NOT NULL,
    page_path TEXT NOT NULL,
    target_href TEXT,
    label TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_analytics_events_name_created
    ON fwp_analytics_events (event_name, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_fwp_analytics_events_path_created
    ON fwp_analytics_events (page_path, created_at DESC)`,
];

async function getWorkerDb(): Promise<D1Database | null> {
  try {
    const mod = (await import('cloudflare:workers')) as {
      env?: { DB?: D1Database };
    };
    return mod?.env?.DB ?? null;
  } catch {
    return null;
  }
}

async function ensurePartnershipTable(db: D1Database): Promise<void> {
  for (const statement of INQUIRY_DDL_STATEMENTS) {
    await db.prepare(statement).run();
  }
}

async function ensureAnalyticsTable(db: D1Database): Promise<void> {
  for (const statement of ANALYTICS_DDL_STATEMENTS) {
    await db.prepare(statement).run();
  }
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanMultiline(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function generateReferenceCode(): string {
  const year = new Date().getUTCFullYear();
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const num = (buf[0] % 9000) + 1000;
  return `MITRA-${year}-${String(num).padStart(4, '0')}`;
}

export function buildPartnershipWaUrl(input: {
  referenceCode?: string;
  organizationName: string;
  partnerType: string;
  picName: string;
  collaborationModel: string;
  projectInterest?: string;
}): string {
  const lines = [
    "Assalamu'alaikum Sekretariat FWP, kami mengajukan penjajakan kemitraan strategis.",
    '',
    '*Ringkasan Pengajuan Kemitraan:*',
  ];
  if (input.referenceCode) {
    lines.push(`- Kode Referensi: ${input.referenceCode}`);
  }
  lines.push(`- Lembaga/Perusahaan: ${input.organizationName}`);
  lines.push(`- Jenis Mitra: ${input.partnerType}`);
  lines.push(`- Model Kolaborasi: ${input.collaborationModel}`);
  if (input.projectInterest) {
    lines.push(`- Proyek/Program Diminati: ${input.projectInterest}`);
  }
  lines.push(`- Nama PIC: ${input.picName}`);
  lines.push('');
  lines.push('Mohon arahan penjadwalan diskusi dan tindak lanjut kemitraan. Terima kasih.');

  return `https://wa.me/${FWP_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function validatePartnershipInquiry(raw: PartnershipInquiryInput): {
  valid: boolean;
  data?: ValidatedPartnershipInquiry;
  error?: string;
  fieldErrors?: Record<string, string>;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Payload pengajuan tidak valid.' };
  }

  const honeypot = typeof raw.websiteUrl === 'string' ? raw.websiteUrl.trim() : '';
  if (honeypot.length > 0) {
    return { valid: false, error: 'Permintaan tidak valid.' };
  }

  const organizationName = cleanString(raw.organizationName, 160);
  const partnerType = cleanString(raw.partnerType, 100);
  const picName = cleanString(raw.picName, 120);
  const picRole = cleanString(raw.picRole, 120);
  const email = cleanString(raw.email, 160).toLowerCase();
  const phone = cleanString(raw.phone, 32);
  const collaborationModel = cleanString(raw.collaborationModel, 100);
  const projectInterest = cleanString(raw.projectInterest, 200);
  const summary = cleanMultiline(raw.summary, 2000);
  const consent = raw.consent === true;

  const fieldErrors: Record<string, string> = {};

  if (organizationName.length < 2) {
    fieldErrors.organizationName = 'Nama perusahaan atau lembaga wajib diisi (minimal 2 karakter).';
  }
  if (!partnerType) {
    fieldErrors.partnerType = 'Jenis mitra wajib dipilih.';
  }
  if (picName.length < 2) {
    fieldErrors.picName = 'Nama penanggung jawab (PIC) wajib diisi.';
  }
  if (!EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Format email resmi tidak valid.';
  }

  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 8 || phoneDigits.length > 16) {
    fieldErrors.phone = 'Nomor HP/WhatsApp wajib valid (8–16 digit angka).';
  }

  if (!collaborationModel) {
    fieldErrors.collaborationModel = 'Model kolaborasi strategis wajib dipilih.';
  }
  if (!consent) {
    fieldErrors.consent = 'Mohon setujui pernyataan persetujuan tindak lanjut.';
  }

  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return { valid: false, error: firstError, fieldErrors };
  }

  return {
    valid: true,
    data: {
      organizationName,
      partnerType,
      picName,
      picRole,
      email,
      phone,
      collaborationModel,
      projectInterest,
      summary,
    },
  };
}

export async function submitPartnershipInquiry(
  raw: PartnershipInquiryInput,
): Promise<PartnershipSubmitResult> {
  const validation = validatePartnershipInquiry(raw);
  if (!validation.valid || !validation.data) {
    return {
      ok: false,
      status: 400,
      error: validation.error ?? 'Data pengajuan kemitraan belum lengkap.',
      fieldErrors: validation.fieldErrors,
    };
  }

  const clean = validation.data;
  const db = await getWorkerDb();
  if (!db) {
    const waConfirmUrl = buildPartnershipWaUrl(clean);
    return {
      ok: false,
      status: 503,
      code: 'DB_UNAVAILABLE',
      error:
        'Basis data pengajuan belum terhubung pada lingkungan ini. Silakan teruskan pengajuan Anda langsung ke WhatsApp Sekretariat FWP.',
      waConfirmUrl,
    };
  }

  try {
    await ensurePartnershipTable(db);
    const createdAt = new Date().toISOString();

    for (let attempt = 0; attempt < 5; attempt++) {
      const id = crypto.randomUUID();
      const referenceCode =
        attempt < 4
          ? generateReferenceCode()
          : `MITRA-${new Date().getUTCFullYear()}-${id.slice(0, 6).toUpperCase()}`;

      try {
        await db
          .prepare(
            `INSERT INTO fwp_partnership_inquiries (
              id, reference_code, organization_name, partner_type,
              pic_name, pic_role, email, phone,
              collaboration_model, project_interest, summary, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`,
          )
          .bind(
            id,
            referenceCode,
            clean.organizationName,
            clean.partnerType,
            clean.picName,
            clean.picRole || null,
            clean.email,
            clean.phone,
            clean.collaborationModel,
            clean.projectInterest || null,
            clean.summary || null,
            createdAt,
          )
          .run();

        const waConfirmUrl = buildPartnershipWaUrl({
          referenceCode,
          organizationName: clean.organizationName,
          partnerType: clean.partnerType,
          picName: clean.picName,
          collaborationModel: clean.collaborationModel,
          projectInterest: clean.projectInterest,
        });

        return {
          ok: true,
          status: 201,
          referenceCode,
          waConfirmUrl,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.toLowerCase().includes('unique') && attempt < 4) {
          continue;
        }
        throw err;
      }
    }

    const fallbackWa = buildPartnershipWaUrl(clean);
    return {
      ok: false,
      status: 503,
      code: 'DB_WRITE_FAILED',
      error: 'Gagal menerbitkan nomor referensi. Silakan lanjutkan melalui WhatsApp Sekretariat FWP.',
      waConfirmUrl: fallbackWa,
    };
  } catch {
    const waConfirmUrl = buildPartnershipWaUrl(clean);
    return {
      ok: false,
      status: 503,
      code: 'DB_ERROR',
      error:
        'Terjadi kendala saat menyimpan pengajuan kemitraan. Silakan teruskan langsung melalui WhatsApp Sekretariat FWP.',
      waConfirmUrl,
    };
  }
}

export function sanitizeAnalyticsPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  let candidate = raw.trim();
  if (!candidate) return '/';

  if (/^https?:\/\//i.test(candidate)) {
    try {
      candidate = new URL(candidate).pathname;
    } catch {
      candidate = '/';
    }
  }

  candidate = candidate.split(/[?#]/)[0] ?? '/';
  candidate = candidate.replace(EMAIL_SUBSTRING_REGEX, '').trim();
  if (!candidate.startsWith('/')) {
    candidate = `/${candidate}`;
  }
  candidate = candidate.replace(/\/{2,}/g, '/');
  return (candidate || '/').slice(0, 160);
}

export function sanitizeAnalyticsTarget(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;

  const lower = candidate.toLowerCase();
  if (lower.startsWith('mailto:')) return 'mailto:redacted';
  if (lower.startsWith('tel:')) return 'tel:redacted';

  candidate = candidate.split(/[?#]/)[0] ?? '';
  candidate = candidate.replace(EMAIL_SUBSTRING_REGEX, '').trim();
  if (!candidate) return null;
  return candidate.slice(0, 240);
}

export function sanitizeAnalyticsLabel(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(EMAIL_SUBSTRING_REGEX, '')
    .replace(/\?[^\s]*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || null;
}

export function parseAndValidateAnalyticsEvent(raw: AnalyticsEventInput): {
  valid: boolean;
  eventName?: AnalyticsEventName;
  pagePath?: string;
  targetHref?: string | null;
  label?: string | null;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Payload analytics tidak valid.' };
  }

  const candidateEvent = raw.event ?? raw.eventName ?? raw.event_name;
  const eventName = typeof candidateEvent === 'string' ? candidateEvent.trim() : '';

  if (!ALLOWED_ANALYTICS_EVENTS.includes(eventName as AnalyticsEventName)) {
    return { valid: false, error: 'Event analytics tidak diizinkan.' };
  }

  const pagePath = sanitizeAnalyticsPath(raw.pagePath ?? raw.page_path ?? raw.path);
  const targetHref = sanitizeAnalyticsTarget(
    raw.targetHref ?? raw.target_href ?? raw.href ?? raw.target,
  );
  const label = sanitizeAnalyticsLabel(raw.label ?? raw.eventLabel);

  return {
    valid: true,
    eventName: eventName as AnalyticsEventName,
    pagePath,
    targetHref,
    label,
  };
}

export async function recordAnalyticsEvent(
  raw: AnalyticsEventInput,
): Promise<{ ok: boolean; status: number; error?: string }> {
  const parsed = parseAndValidateAnalyticsEvent(raw);
  if (!parsed.valid || !parsed.eventName || !parsed.pagePath) {
    return { ok: false, status: 400, error: parsed.error ?? 'Event tidak valid.' };
  }

  try {
    const db = await getWorkerDb();
    if (!db) {
      return { ok: true, status: 202 };
    }

    await ensureAnalyticsTable(db);
    await db
      .prepare(
        `INSERT INTO fwp_analytics_events (id, event_name, page_path, target_href, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        parsed.eventName,
        parsed.pagePath,
        parsed.targetHref ?? null,
        parsed.label ?? null,
        new Date().toISOString(),
      )
      .run();
  } catch {
    // Non-blocking privacy-safe analytics: never block caller when DB is unavailable
  }

  return { ok: true, status: 202 };
}
