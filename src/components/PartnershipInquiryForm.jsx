import { useRef, useState } from 'react';

const PARTNER_TYPES = [
  'Korporasi / BUMN',
  'Lembaga Keuangan Syariah',
  'Lembaga Nazhir / Filantropi',
  'Perguruan Tinggi / Lembaga Riset',
  'Pemerintah / Regulator',
  'Media / Komunitas',
];

const COLLABORATION_MODELS = [
  'Co-funding Prospektus',
  'CSR & Pembiayaan Syariah',
  'Riset & Inkubasi Nazhir',
  'Kemitraan Forum / Event',
];

const FEATURED_PROJECTS = [
  'Klinik Hemodialisa Terpadu',
  'Sentra Agrobisnis Kopi Wakaf',
  'Rumah Sakit Ibu & Anak',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-strong)',
  fontSize: '0.94rem',
  background: 'var(--surface-white)',
  color: 'var(--ink-primary)',
};

const labelStyle = {
  display: 'block',
  fontSize: '0.84rem',
  fontWeight: 700,
  color: 'var(--navy-900)',
  marginBottom: 6,
};

function emitAnalytics(eventName, label, targetHref = '') {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const payload = JSON.stringify({
      event: eventName,
      pagePath: window.location.pathname,
      targetHref: targetHref ? targetHref.split(/[?#]/)[0] : null,
      label,
    });
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
      navigator.sendBeacon('/api/analytics/event', blob);
    } else if (typeof fetch === 'function') {
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Non-blocking analytics
  }
}

function buildClientWaUrl(formData, referenceCode = '') {
  const lines = [
    "Assalamu'alaikum Sekretariat FWP, kami mengajukan penjajakan kemitraan strategis.",
    '',
    '*Ringkasan Pengajuan Kemitraan:*',
  ];
  if (referenceCode) {
    lines.push(`- Kode Referensi: ${referenceCode}`);
  }
  lines.push(`- Lembaga/Perusahaan: ${formData.organizationName.trim()}`);
  lines.push(`- Jenis Mitra: ${formData.partnerType}`);
  lines.push(`- Model Kolaborasi: ${formData.collaborationModel}`);
  if (formData.projectInterest.trim()) {
    lines.push(`- Proyek/Program Diminati: ${formData.projectInterest.trim()}`);
  }
  lines.push(`- Nama PIC: ${formData.picName.trim()}`);
  lines.push('');
  lines.push('Mohon arahan tindak lanjut jadwal diskusi. Terima kasih.');
  return `https://wa.me/6281389667055?text=${encodeURIComponent(lines.join('\n'))}`;
}

export default function PartnershipInquiryForm({ defaultProject = '', defaultModel = '' }) {
  const resolvedInitialModel = COLLABORATION_MODELS.includes(defaultModel)
    ? defaultModel
    : defaultProject
      ? 'Co-funding Prospektus'
      : COLLABORATION_MODELS[0];

  const [formData, setFormData] = useState({
    organizationName: '',
    partnerType: PARTNER_TYPES[0],
    picName: '',
    picRole: '',
    email: '',
    phone: '',
    collaborationModel: resolvedInitialModel,
    projectInterest: defaultProject || '',
    summary: '',
    consent: false,
    websiteUrl: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);
  const [fallbackState, setFallbackState] = useState(null);

  const hasStartedRef = useRef(false);

  const markFormStart = () => {
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      emitAnalytics('form_start', 'partnership_inquiry_form');
    }
  };

  const handleChange = (e) => {
    markFormStart();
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

  const selectQuickProject = (projectTitle) => {
    markFormStart();
    setFormData((prev) => ({
      ...prev,
      projectInterest: projectTitle,
      collaborationModel: projectTitle ? 'Co-funding Prospektus' : prev.collaborationModel,
    }));
  };

  const validateClient = () => {
    const errors = {};
    if (formData.organizationName.trim().length < 2) {
      errors.organizationName = 'Nama perusahaan atau lembaga wajib diisi.';
    }
    if (!formData.partnerType) {
      errors.partnerType = 'Jenis mitra wajib dipilih.';
    }
    if (formData.picName.trim().length < 2) {
      errors.picName = 'Nama penanggung jawab (PIC) wajib diisi.';
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      errors.email = 'Mohon masukkan alamat email resmi yang valid.';
    }
    const digits = formData.phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 16) {
      errors.phone = 'Nomor HP/WhatsApp wajib valid (8–16 digit angka).';
    }
    if (!formData.collaborationModel) {
      errors.collaborationModel = 'Model kolaborasi wajib dipilih.';
    }
    if (!formData.consent) {
      errors.consent = 'Mohon centang persetujuan tindak lanjut.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    markFormStart();
    setError('');
    setFallbackState(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setError(Object.values(clientErrors)[0]);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/partnerships/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationName: formData.organizationName.trim(),
          partnerType: formData.partnerType,
          picName: formData.picName.trim(),
          picRole: formData.picRole.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          collaborationModel: formData.collaborationModel,
          projectInterest: formData.projectInterest.trim(),
          summary: formData.summary.trim(),
          consent: formData.consent,
          websiteUrl: formData.websiteUrl,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.ok) {
        emitAnalytics('form_submit', formData.collaborationModel, '/api/partnerships/inquire');
        setConfirmation({
          referenceCode: data.referenceCode,
          waConfirmUrl: data.waConfirmUrl || buildClientWaUrl(formData, data.referenceCode),
          organizationName: formData.organizationName.trim(),
          collaborationModel: formData.collaborationModel,
          projectInterest: formData.projectInterest.trim(),
          picName: formData.picName.trim(),
        });
        return;
      }

      if (response.status === 503 && data.waConfirmUrl) {
        emitAnalytics('form_submit', `${formData.collaborationModel}:wa_fallback`, '/api/partnerships/inquire');
        setFallbackState({
          message:
            data.error ||
            'Penyimpanan daring sementara tidak tersedia. Silakan lanjutkan konfirmasi melalui WhatsApp Sekretariat FWP.',
          waConfirmUrl: data.waConfirmUrl,
        });
        return;
      }

      if (data.fieldErrors) {
        setFieldErrors(data.fieldErrors);
      }
      setError(data.error || 'Gagal mengirim pengajuan kemitraan. Mohon periksa kembali data Anda.');
    } catch {
      const waFallback = buildClientWaUrl(formData);
      setFallbackState({
        message:
          'Koneksi ke server terputus. Data Anda dapat langsung dikirimkan melalui WhatsApp resmi Sekretariat FWP.',
        waConfirmUrl: waFallback,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmation(null);
    setFallbackState(null);
    setError('');
    setFieldErrors({});
    hasStartedRef.current = false;
    setFormData((prev) => ({
      ...prev,
      organizationName: '',
      picName: '',
      picRole: '',
      email: '',
      phone: '',
      summary: '',
      consent: false,
      websiteUrl: '',
    }));
  };

  if (confirmation) {
    return (
      <div
        role="status"
        style={{
          background: 'var(--green-50)',
          border: '1px solid rgba(45, 90, 12, 0.25)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px',
        }}
      >
        <div className="eyebrow-pill" style={{ marginBottom: 14 }}>
          Pengajuan Kemitraan Tercatat
        </div>
        <h3 style={{ marginBottom: 8, color: 'var(--navy-900)' }}>
          Terima kasih, {confirmation.picName}
        </h3>
        <p style={{ fontSize: '0.95rem', marginBottom: 18 }}>
          Inisiatif kemitraan dari <strong>{confirmation.organizationName}</strong> telah kami catat
          untuk ditinjau oleh Tim Bidang Kolaborasi dan Unit Manajemen Investasi (UMI) FWP.
        </p>

        <div
          style={{
            background: 'var(--surface-white)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '16px 18px',
            marginBottom: 20,
          }}
        >
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--ink-muted)',
              marginBottom: 4,
            }}
          >
            Nomor Referensi Pengajuan
          </div>
          <div
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '1.35rem',
              fontWeight: 800,
              color: 'var(--green-700)',
              marginBottom: 10,
            }}
          >
            {confirmation.referenceCode}
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', display: 'grid', gap: 4 }}>
            <div>
              <strong>Model Kolaborasi:</strong> {confirmation.collaborationModel}
            </div>
            {confirmation.projectInterest && (
              <div>
                <strong>Proyek / Fokus:</strong> {confirmation.projectInterest}
              </div>
            )}
            <div>
              <strong>Status:</strong> Menunggu Review Tim FWP (estimasi 2&times;24 jam kerja)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {confirmation.waConfirmUrl && (
            <a
              href={confirmation.waConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm"
              data-no-global-track="true"
              onClick={() =>
                emitAnalytics(
                  'outbound_click',
                  'partnership_whatsapp_confirm',
                  'https://wa.me/6281389667055',
                )
              }
            >
              Konfirmasi via WhatsApp Sekretariat &rarr;
            </a>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={handleReset}>
            Ajukan Kemitraan Lain
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-9999px',
          width: 1,
          height: 1,
          overflow: 'hidden',
          opacity: 0,
        }}
      >
        <label htmlFor="partner-website-url">Website URL</label>
        <input
          id="partner-website-url"
          type="text"
          name="websiteUrl"
          value={formData.websiteUrl}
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
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {fallbackState && (
        <div
          role="status"
          style={{
            background: 'var(--gold-50)',
            border: '1px solid var(--gold-400)',
            borderRadius: 'var(--radius-md)',
            padding: '16px',
          }}
        >
          <p style={{ fontSize: '0.92rem', color: 'var(--navy-900)', fontWeight: 600, marginBottom: 12 }}>
            {fallbackState.message}
          </p>
          <a
            href={fallbackState.waConfirmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
            data-no-global-track="true"
            onClick={() =>
              emitAnalytics(
                'outbound_click',
                'partnership_whatsapp_fallback',
                'https://wa.me/6281389667055',
              )
            }
          >
            Kirim Pengajuan via WhatsApp Sekretariat &rarr;
          </a>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="partner-org" style={labelStyle}>
            Nama Perusahaan / Lembaga *
          </label>
          <input
            id="partner-org"
            type="text"
            name="organizationName"
            value={formData.organizationName}
            onChange={handleChange}
            placeholder="Contoh: Bank Syariah Nusantara / PT ..."
            required
            style={inputStyle}
          />
          {fieldErrors.organizationName && (
            <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#b91c1c' }}>
              {fieldErrors.organizationName}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="partner-type" style={labelStyle}>
            Jenis Mitra *
          </label>
          <select
            id="partner-type"
            name="partnerType"
            value={formData.partnerType}
            onChange={handleChange}
            style={inputStyle}
          >
            {PARTNER_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="partner-pic" style={labelStyle}>
            Nama Penanggung Jawab (PIC) *
          </label>
          <input
            id="partner-pic"
            type="text"
            name="picName"
            value={formData.picName}
            onChange={handleChange}
            placeholder="Nama lengkap narahubung"
            required
            style={inputStyle}
          />
          {fieldErrors.picName && (
            <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#b91c1c' }}>
              {fieldErrors.picName}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="partner-role" style={labelStyle}>
            Jabatan / Divisi
          </label>
          <input
            id="partner-role"
            type="text"
            name="picRole"
            value={formData.picRole}
            onChange={handleChange}
            placeholder="Contoh: Kepala Divisi CSR / Unit Syariah"
            style={inputStyle}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="partner-email" style={labelStyle}>
            Email Resmi *
          </label>
          <input
            id="partner-email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="nama@instansi.co.id"
            required
            style={inputStyle}
          />
          {fieldErrors.email && (
            <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#b91c1c' }}>
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="partner-phone" style={labelStyle}>
            No. HP / WhatsApp *
          </label>
          <input
            id="partner-phone"
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="08xxxxxxxxxx"
            required
            style={inputStyle}
          />
          {fieldErrors.phone && (
            <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#b91c1c' }}>
              {fieldErrors.phone}
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div>
          <label htmlFor="partner-model" style={labelStyle}>
            Model Kolaborasi Strategis *
          </label>
          <select
            id="partner-model"
            name="collaborationModel"
            value={formData.collaborationModel}
            onChange={handleChange}
            style={inputStyle}
          >
            {COLLABORATION_MODELS.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="partner-project" style={labelStyle}>
            Proyek / Program Diminati (Opsional)
          </label>
          <input
            id="partner-project"
            type="text"
            name="projectInterest"
            value={formData.projectInterest}
            onChange={handleChange}
            placeholder="Contoh: Klinik Hemodialisa Terpadu"
            style={inputStyle}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
          Pilih cepat prospektus:
        </span>
        {FEATURED_PROJECTS.map((title) => {
          const isSelected = formData.projectInterest === title;
          return (
            <button
              key={title}
              type="button"
              onClick={() => selectQuickProject(isSelected ? '' : title)}
              className={`filter-chip ${isSelected ? 'is-active' : ''}`}
              style={{ minHeight: 30, padding: '4px 12px', fontSize: '0.78rem' }}
            >
              {title}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="partner-summary" style={labelStyle}>
          Ringkasan Rencana Kolaborasi / Kebutuhan
        </label>
        <textarea
          id="partner-summary"
          name="summary"
          rows={4}
          value={formData.summary}
          onChange={handleChange}
          placeholder="Ceritakan secara singkat fokus sektor, estimasi kapasitas dukungan, atau agenda diskusi yang diinginkan."
          style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.55 }}
        />
      </div>

      <label
        style={{
          display: 'flex',
          gap: 10,
          alignItems: 'flex-start',
          fontSize: '0.84rem',
          color: 'var(--ink-secondary)',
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
          Saya menyatakan data di atas benar dan menyetujui Sekretariat serta Unit Manajemen Investasi
          Forum Wakaf Produktif menghubungi kami untuk tindak lanjut penjajakan kemitraan. *
        </span>
      </label>
      {fieldErrors.consent && (
        <span style={{ display: 'block', marginTop: -10, fontSize: '0.78rem', color: '#b91c1c' }}>
          {fieldErrors.consent}
        </span>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="btn btn-primary"
        style={{
          width: '100%',
          minHeight: 48,
          opacity: isSubmitting ? 0.72 : 1,
          cursor: isSubmitting ? 'wait' : 'pointer',
        }}
      >
        {isSubmitting ? 'Mengirim Pengajuan Kemitraan...' : 'Kirim Pengajuan Kemitraan'}
      </button>
    </form>
  );
}
