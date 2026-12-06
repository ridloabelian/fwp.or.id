import { useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, MessageCircle, Loader2, ShieldCheck } from 'lucide-react';

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 'var(--radius-sm, 8px)',
  border: '1px solid var(--border-strong, #c5d3cc)',
  fontSize: '0.94rem',
  background: 'var(--surface-white, #ffffff)',
  color: 'var(--ink-primary, #132c3f)',
};

const labelStyle = {
  display: 'block',
  fontSize: '0.84rem',
  fontWeight: 700,
  color: 'var(--navy-900, #0c2230)',
  marginBottom: 6,
};

const TIER_OPTIONS = [
  'Anggota Biasa (Silver)',
  'Anggota Luar Biasa (Gold)',
  'Anggota Kehormatan (Platinum)',
];

function sendAnalyticsEvent(eventName, label) {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
      return;
    }
    const payload = JSON.stringify({
      event: eventName,
      path: typeof window !== 'undefined' ? window.location.pathname : '/daftar-anggota',
      target: '/api/members/apply',
      label: String(label || '').slice(0, 120),
    });
    const blob = new Blob([payload], { type: 'application/json' });
    navigator.sendBeacon('/api/analytics/event', blob);
  } catch {
    // Non-blocking analytics failure
  }
}

function buildFallbackWaUrl(formData) {
  const lines = [
    'Assalamualaikum wr. wb. Kami ingin mengajukan pendaftaran keanggotaan lembaga di Forum Wakaf Produktif.',
    '',
    '*Data Pendaftaran Lembaga:*',
    `- Nama Lembaga: ${formData.lembaga.trim()}`,
    `- Nama Ketua / Pimpinan: ${formData.ketua.trim()}`,
    `- Wilayah / Provinsi: ${formData.wilayah.trim() || '-'}`,
    `- No. STBPN (BWI): ${formData.stbpn.trim() || '-'}`,
    `- No. HP / WhatsApp: ${formData.hp.trim()}`,
    `- Email Resmi: ${formData.email.trim()}`,
    `- Kategori Keanggotaan: ${formData.jenis}`,
    '',
    'Mohon arahan verifikasi dokumen legalitas dan instruksi administrasi selanjutnya. Terima kasih.',
  ];
  return `https://wa.me/6281389667055?text=${encodeURIComponent(lines.join('\n'))}`;
}

export default function RegisterMemberForm({ defaultTier }) {
  const initialTier = TIER_OPTIONS.includes(defaultTier) ? defaultTier : 'Anggota Biasa (Silver)';
  const [formData, setFormData] = useState({
    lembaga: '',
    ketua: '',
    stbpn: '',
    wilayah: '',
    website: '',
    hp: '',
    email: '',
    jenis: initialTier,
    consent: true,
    publicConsent: false,
    companyWebsite: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [fallbackWaUrl, setFallbackWaUrl] = useState('');
  const [submission, setSubmission] = useState(null);
  const hasTrackedStartRef = useRef(false);

  const trackFormStart = () => {
    if (hasTrackedStartRef.current) return;
    hasTrackedStartRef.current = true;
    sendAnalyticsEvent('form_start', 'pendaftaran_anggota');
  };

  const handleChange = (e) => {
    trackFormStart();
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const validateClient = () => {
    const errs = {};
    if (formData.lembaga.trim().length < 3) {
      errs.lembaga = 'Nama lembaga / yayasan minimal 3 karakter.';
    }
    if (formData.ketua.trim().length < 2) {
      errs.ketua = 'Nama ketua / pimpinan wajib diisi.';
    }
    const hpClean = formData.hp.trim();
    const hpDigits = hpClean.replace(/\D/g, '');
    if (hpDigits.length < 8 || hpDigits.length > 16) {
      errs.hp = 'Masukkan nomor HP / WhatsApp PIC yang valid (8–16 digit).';
    }
    const emailClean = formData.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailClean)) {
      errs.email = 'Format email resmi lembaga tidak valid.';
    }
    if (!formData.consent) {
      errs.consent = 'Mohon centang pernyataan kebenaran data sebelum melanjutkan.';
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError(Object.values(clientErrors)[0]);
      return;
    }

    setError('');
    setFieldErrors({});
    setFallbackWaUrl('');
    setLoading(true);
    sendAnalyticsEvent('form_submit', formData.jenis);

    try {
      const response = await fetch('/api/members/apply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.ok && payload?.ok) {
        setSubmission({
          referenceCode: payload.referenceCode,
          applicationId: payload.applicationId,
          storageBackend: payload.storageBackend,
          duplicateHint: payload.duplicateHint || null,
          waConfirmUrl: payload.waConfirmUrl || buildFallbackWaUrl(formData),
          lembaga: formData.lembaga.trim(),
          jenis: formData.jenis,
        });
        setLoading(false);
        return;
      }

      if (payload?.fieldErrors && typeof payload.fieldErrors === 'object') {
        setFieldErrors(payload.fieldErrors);
      }

      setError(
        payload?.error ||
          'Gagal mengirim pendaftaran. Anda dapat mencoba lagi atau mengirim konfirmasi langsung via WhatsApp Sekretariat.',
      );

      if (response.status === 503 || payload?.waConfirmUrl) {
        setFallbackWaUrl(payload?.waConfirmUrl || buildFallbackWaUrl(formData));
      }
    } catch {
      setError(
        'Koneksi ke server pendaftaran terganggu. Gunakan tombol WhatsApp di bawah untuk mengirim data langsung ke Sekretariat FWP.',
      );
      setFallbackWaUrl(buildFallbackWaUrl(formData));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSubmission(null);
    setError('');
    setFieldErrors({});
    setFallbackWaUrl('');
    setFormData((prev) => ({
      ...prev,
      lembaga: '',
      ketua: '',
      stbpn: '',
      wilayah: '',
      website: '',
      hp: '',
      email: '',
      companyWebsite: '',
    }));
  };

  if (submission) {
    return (
      <div
        className="fwp-card"
        role="status"
        aria-live="polite"
        style={{
          border: '2px solid var(--green-500, #8bc53f)',
          background: 'var(--surface-white, #ffffff)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 42,
                height: 42,
                borderRadius: 'var(--radius-full, 9999px)',
                background: 'var(--green-50, #eff7e6)',
                color: 'var(--green-700, #2d5a0c)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <CheckCircle2 size={22} />
            </span>
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--green-700, #2d5a0c)' }}>
                Pengajuan Diterima Sistem
              </div>
              <h3 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--navy-900, #0c2230)' }}>
                {submission.lembaga}
              </h3>
            </div>
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 'var(--radius-full, 9999px)',
              background: 'var(--gold-50, #fdf8e6)',
              border: '1px solid var(--gold-400, #e8cf78)',
              color: '#7c5c06',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={14} /> Menunggu Review Sekretariat
          </span>
        </div>

        <div
          style={{
            padding: '16px 18px',
            borderRadius: 'var(--radius-md, 12px)',
            background: 'var(--surface-canvas, #f8faf9)',
            border: '1px solid var(--border-subtle, #dce6e1)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 14,
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted, #5a7080)' }}>
              Kode Referensi Pengajuan
            </div>
            <div style={{ fontFamily: 'monospace', fontSize: '1.18rem', fontWeight: 800, color: 'var(--navy-900, #0c2230)', marginTop: 4 }}>
              {submission.referenceCode}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted, #5a7080)' }}>
              Kategori Keanggotaan
            </div>
            <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--navy-800, #132c3f)', marginTop: 4 }}>
              {submission.jenis}
            </div>
          </div>
        </div>

        {submission.duplicateHint && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md, 12px)',
              background: 'var(--cyan-50, #e8f7fa)',
              border: '1px solid rgba(8, 123, 146, 0.25)',
              color: 'var(--cyan-700, #087b92)',
              fontSize: '0.88rem',
              lineHeight: 1.55,
            }}
          >
            <strong>Catatan Rekonsiliasi:</strong> {submission.duplicateHint}
          </div>
        )}

        <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--ink-secondary, #415666)', lineHeight: 1.6 }}>
          Simpan kode referensi <strong>{submission.referenceCode}</strong> untuk pelacakan verifikasi berkas oleh tim Sekretariat Nasional FWP. Anda juga dapat mempercepat koordinasi berkas legalitas melalui WhatsApp resmi di bawah ini.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <a
            href={submission.waConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-accent"
          >
            <MessageCircle size={18} /> Konfirmasi via WhatsApp Sekretariat
          </a>
          <button type="button" onClick={handleReset} className="btn btn-outline btn-sm">
            Ajukan Lembaga Lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="fwp-card"
      noValidate
      style={{ display: 'flex', flexDirection: 'column', gap: 18, position: 'relative' }}
    >
      <style>{`@keyframes fwpSpin { to { transform: rotate(360deg); } }`}</style>
      {/* Anti-spam honeypot field — intentionally off-screen */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-9999px',
          width: 1,
          height: 1,
          overflow: 'hidden',
        }}
      >
        <label htmlFor="reg-company-website">Situs Perusahaan</label>
        <input
          id="reg-company-website"
          type="text"
          name="companyWebsite"
          value={formData.companyWebsite}
          onChange={handleChange}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {error && (
        <div
          role="alert"
          style={{
            color: '#991b1b',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            padding: 14,
            borderRadius: 'var(--radius-md, 12px)',
            fontSize: '0.9rem',
            fontWeight: 600,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
          {fallbackWaUrl && (
            <div>
              <a
                href={fallbackWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-accent btn-sm"
              >
                <MessageCircle size={16} /> Kirim Manual via WhatsApp Sekretariat
              </a>
            </div>
          )}
        </div>
      )}

      <div>
        <label htmlFor="reg-lembaga" style={labelStyle}>
          Nama Lembaga / Yayasan *
        </label>
        <input
          id="reg-lembaga"
          type="text"
          name="lembaga"
          value={formData.lembaga}
          onChange={handleChange}
          placeholder="Contoh: Yayasan Wakaf Produktif Umat"
          required
          aria-invalid={Boolean(fieldErrors.lembaga)}
          style={{
            ...inputStyle,
            borderColor: fieldErrors.lembaga ? '#dc2626' : inputStyle.border,
          }}
        />
        {fieldErrors.lembaga && (
          <p style={{ color: '#b91c1c', fontSize: '0.8rem', margin: '4px 0 0' }}>
            {fieldErrors.lembaga}
          </p>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="reg-ketua" style={labelStyle}>
            Nama Ketua / Pimpinan Lembaga *
          </label>
          <input
            id="reg-ketua"
            type="text"
            name="ketua"
            value={formData.ketua}
            onChange={handleChange}
            placeholder="Contoh: Ahmad Hidayat"
            required
            aria-invalid={Boolean(fieldErrors.ketua)}
            style={{
              ...inputStyle,
              borderColor: fieldErrors.ketua ? '#dc2626' : inputStyle.border,
            }}
          />
          {fieldErrors.ketua && (
            <p style={{ color: '#b91c1c', fontSize: '0.8rem', margin: '4px 0 0' }}>
              {fieldErrors.ketua}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-wilayah" style={labelStyle}>
            Provinsi / Kota Domisili
          </label>
          <input
            id="reg-wilayah"
            type="text"
            name="wilayah"
            value={formData.wilayah}
            onChange={handleChange}
            placeholder="Contoh: Jawa Barat / Bandung"
            style={inputStyle}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="reg-stbpn" style={labelStyle}>
            No. STBPN dari BWI
          </label>
          <input
            id="reg-stbpn"
            type="text"
            name="stbpn"
            value={formData.stbpn}
            onChange={handleChange}
            placeholder="Contoh: 3.3.00001 (kosongkan jika non-Nazhir)"
            style={inputStyle}
          />
        </div>

        <div>
          <label htmlFor="reg-website" style={labelStyle}>
            Website Resmi Lembaga
          </label>
          <input
            id="reg-website"
            type="url"
            name="website"
            value={formData.website}
            onChange={handleChange}
            placeholder="https://lembaga.or.id"
            aria-invalid={Boolean(fieldErrors.website)}
            style={{
              ...inputStyle,
              borderColor: fieldErrors.website ? '#dc2626' : inputStyle.border,
            }}
          />
          {fieldErrors.website && (
            <p style={{ color: '#b91c1c', fontSize: '0.8rem', margin: '4px 0 0' }}>
              {fieldErrors.website}
            </p>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="reg-hp" style={labelStyle}>
            No. HP / WhatsApp PIC *
          </label>
          <input
            id="reg-hp"
            type="tel"
            name="hp"
            value={formData.hp}
            onChange={handleChange}
            placeholder="08xxxxxxxxxx"
            required
            aria-invalid={Boolean(fieldErrors.hp)}
            style={{
              ...inputStyle,
              borderColor: fieldErrors.hp ? '#dc2626' : inputStyle.border,
            }}
          />
          {fieldErrors.hp && (
            <p style={{ color: '#b91c1c', fontSize: '0.8rem', margin: '4px 0 0' }}>
              {fieldErrors.hp}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="reg-email" style={labelStyle}>
            Email Resmi Lembaga *
          </label>
          <input
            id="reg-email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="sekretariat@lembaga.or.id"
            required
            aria-invalid={Boolean(fieldErrors.email)}
            style={{
              ...inputStyle,
              borderColor: fieldErrors.email ? '#dc2626' : inputStyle.border,
            }}
          />
          {fieldErrors.email && (
            <p style={{ color: '#b91c1c', fontSize: '0.8rem', margin: '4px 0 0' }}>
              {fieldErrors.email}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="reg-jenis" style={labelStyle}>
          Kategori Keanggotaan *
        </label>
        <select
          id="reg-jenis"
          name="jenis"
          value={formData.jenis}
          onChange={handleChange}
          style={inputStyle}
        >
          <option value="Anggota Biasa (Silver)">Anggota Biasa (Silver) — Rp 2.000.000 / tahun</option>
          <option value="Anggota Luar Biasa (Gold)">Anggota Luar Biasa (Gold) — Rp 2.000.000 / tahun</option>
          <option value="Anggota Kehormatan (Platinum)">Anggota Kehormatan (Platinum) — Rp 15.000.000 / tahun</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: '0.84rem',
            color: 'var(--ink-secondary, #415666)',
            cursor: 'pointer',
            lineHeight: 1.55,
          }}
        >
          <input
            type="checkbox"
            name="consent"
            checked={formData.consent}
            onChange={handleChange}
            style={{ marginTop: 3 }}
          />
          <span>
            Saya menyatakan data lembaga di atas adalah benar dan menyetujui proses verifikasi oleh Sekretariat Forum Wakaf Produktif. *
          </span>
        </label>

        <label
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: '0.84rem',
            color: 'var(--ink-secondary, #415666)',
            cursor: 'pointer',
            lineHeight: 1.55,
          }}
        >
          <input
            type="checkbox"
            name="publicConsent"
            checked={formData.publicConsent}
            onChange={handleChange}
            style={{ marginTop: 3 }}
          />
          <span>
            Setelah pengajuan diverifikasi &amp; disetujui, izinkan nama lembaga, wilayah, dan nomor anggota ditampilkan pada direktori publik Pusat Nazhir FWP.
          </span>
        </label>
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        disabled={loading}
        style={{
          width: '100%',
          minHeight: 48,
          opacity: loading ? 0.75 : 1,
          cursor: loading ? 'wait' : 'pointer',
        }}
      >
        {loading ? (
          <>
            <Loader2 size={18} style={{ animation: 'fwpSpin 1s linear infinite' }} /> Mengirim Pengajuan...
          </>
        ) : (
          'Kirim Pengajuan Keanggotaan'
        )}
      </button>
    </form>
  );
}
