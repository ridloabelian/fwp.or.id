import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  EyeOff,
  FileWarning,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';

const STATUS_META = {
  submitted: { label: 'Diajukan', bg: 'var(--cyan-50)', color: 'var(--cyan-700)' },
  under_review: { label: 'Ditinjau', bg: 'var(--gold-50)', color: '#7c5c06' },
  documents_incomplete: { label: 'Berkas Kurang', bg: '#fff7ed', color: '#9a3412' },
  approved: { label: 'Disetujui', bg: 'var(--green-50)', color: 'var(--green-700)' },
  rejected: { label: 'Ditolak', bg: '#fef2f2', color: '#991b1b' },
  withdrawn: { label: 'Dibatalkan', bg: 'var(--surface-mist)', color: 'var(--ink-muted)' },
  suspended: { label: 'Ditangguhkan', bg: '#fef2f2', color: '#991b1b' },
  draft: { label: 'Draf', bg: 'var(--surface-mist)', color: 'var(--ink-muted)' },
};

const NOTES_REQUIRED = new Set(['documents_incomplete', 'approved', 'rejected', 'suspended']);

function formatDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: status || 'Tidak diketahui',
    bg: 'var(--surface-mist)',
    color: 'var(--ink-secondary)',
  };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px 10px',
        borderRadius: 'var(--radius-full)',
        background: meta.bg,
        color: meta.color,
        fontSize: '0.75rem',
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {meta.label}
    </span>
  );
}

export default function MemberAdminPanel({
  initialApplications = [],
  initialOrganizations = [],
  initialLogs = [],
  initialBackend = 'd1',
  currentUser = { email: '', name: '' },
}) {
  const [activeTab, setActiveTab] = useState('applications');
  const [applications, setApplications] = useState(initialApplications);
  const [organizations, setOrganizations] = useState(initialOrganizations);
  const [logs, setLogs] = useState(initialLogs);
  const [storageBackend, setStorageBackend] = useState(initialBackend);

  const [statusFilter, setStatusFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedAppId, setSelectedAppId] = useState(initialApplications[0]?.id || '');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewPublicConsent, setReviewPublicConsent] = useState(
    Boolean(initialApplications[0]?.publicConsent),
  );

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const regionOptions = useMemo(() => {
    const set = new Set();
    for (const app of applications) {
      if (app.province) set.add(app.province);
    }
    for (const org of organizations) {
      if (org.province) set.add(org.province);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [applications, organizations]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'suspended') {
          if (app.verificationStatus !== 'suspended' && app.membershipStatus !== 'suspended') {
            return false;
          }
        } else if (app.status !== statusFilter) {
          return false;
        }
      }
      if (regionFilter !== 'all' && (app.province || 'Lainnya') !== regionFilter) {
        return false;
      }
      if (!q) return true;
      return [
        app.referenceCode,
        app.legalName,
        app.displayName,
        app.stbpnNumber || '',
        app.province || '',
        app.officialEmail || '',
        app.leaderName || '',
        app.memberNumber || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [applications, statusFilter, regionFilter, searchQuery]);

  const filteredOrganizations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return organizations.filter((org) => {
      if (regionFilter !== 'all' && (org.province || 'Lainnya') !== regionFilter) {
        return false;
      }
      if (!q) return true;
      return [
        org.legalName,
        org.displayName,
        org.stbpnNumber || '',
        org.province || '',
        org.city || '',
        org.memberNumber || '',
        org.officialEmail || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [organizations, regionFilter, searchQuery]);

  const selectedApplication = useMemo(
    () =>
      applications.find((item) => item.id === selectedAppId) ||
      filteredApplications[0] ||
      null,
    [applications, filteredApplications, selectedAppId],
  );

  const stats = useMemo(() => {
    const pendingCount = applications.filter((a) =>
      ['submitted', 'under_review', 'documents_incomplete'].includes(a.status),
    ).length;
    const approvedCount = applications.filter((a) => a.status === 'approved').length;
    const publicCount = organizations.filter(
      (o) => o.verificationStatus === 'verified' && o.publicConsent,
    ).length;
    return {
      totalApps: applications.length,
      pendingCount,
      approvedCount,
      publicCount,
    };
  }, [applications, organizations]);

  const selectApplication = (app) => {
    setSelectedAppId(app.id);
    setReviewNotes(app.reviewNotes || '');
    setReviewPublicConsent(Boolean(app.publicConsent));
    setFeedback({ type: '', text: '' });
  };

  const refreshAllData = async () => {
    setBusy(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/members');
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Gagal memuat ulang data.' });
        return;
      }
      setApplications(data.applications || []);
      setOrganizations(data.organizations || []);
      setLogs(data.logs || []);
      if (data.storageBackend) setStorageBackend(data.storageBackend);
      setFeedback({ type: 'success', text: 'Data registry berhasil diperbarui.' });
    } catch {
      setFeedback({ type: 'error', text: 'Koneksi ke server gagal saat memuat data.' });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewAction = async (nextStatus) => {
    if (!selectedApplication || busy) return;
    const trimmedNotes = reviewNotes.trim();
    if (NOTES_REQUIRED.has(nextStatus) && !trimmedNotes) {
      setFeedback({
        type: 'error',
        text: `Catatan review wajib diisi sebelum menetapkan status "${STATUS_META[nextStatus]?.label || nextStatus}".`,
      });
      return;
    }

    setBusy(true);
    setFeedback({ type: '', text: '' });

    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(selectedApplication.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          reviewNotes: trimmedNotes,
          publicConsent: reviewPublicConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Gagal menyimpan keputusan review.' });
        return;
      }

      await refreshAllData();
      if (data.memberNumber) {
        setFeedback({
          type: 'success',
          text: `Pengajuan disetujui. Nomor anggota resmi diterbitkan: ${data.memberNumber}.`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: `Status pengajuan berhasil diperbarui ke "${STATUS_META[nextStatus]?.label || nextStatus}".`,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Gagal menghubungi API admin review.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleConsent = async (org) => {
    if (busy) return;
    setBusy(true);
    setFeedback({ type: '', text: '' });

    try {
      const res = await fetch(`/api/admin/members/${encodeURIComponent(org.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_consent',
          publicConsent: !org.publicConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Gagal mengubah persetujuan publik.' });
        return;
      }
      await refreshAllData();
      setFeedback({
        type: 'success',
        text: `Consent publik untuk ${org.displayName} diubah menjadi ${!org.publicConsent ? 'Publik Aktif' : 'Privat'}.`,
      });
    } catch {
      setFeedback({ type: 'error', text: 'Koneksi gagal saat mengubah consent publik.' });
    } finally {
      setBusy(false);
    }
  };

  const csvExportUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('format', 'csv');
    params.set('tab', activeTab === 'organizations' ? 'organizations' : 'applications');
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (regionFilter !== 'all') params.set('region', regionFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    return `/api/admin/members?${params.toString()}`;
  }, [activeTab, statusFilter, regionFilter, searchQuery]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Summary Strip */}
      <div className="grid-4">
        <div className="fwp-card" style={{ padding: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
            Total Pengajuan
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 800, color: 'var(--navy-900)', marginTop: 4 }}>
            {stats.totalApps}
          </div>
        </div>
        <div className="fwp-card" style={{ padding: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
            Antrean Review
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 800, color: 'var(--cyan-700)', marginTop: 4 }}>
            {stats.pendingCount}
          </div>
        </div>
        <div className="fwp-card" style={{ padding: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
            Disetujui
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 800, color: 'var(--green-700)', marginTop: 4 }}>
            {stats.approvedCount}
          </div>
        </div>
        <div className="fwp-card" style={{ padding: 20 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', textTransform: 'uppercase' }}>
            Tayang Direktori Publik
          </div>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', fontWeight: 800, color: 'var(--navy-800)', marginTop: 4 }}>
            {stats.publicCount}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 4 }}>
            Backend: <strong>{storageBackend.toUpperCase()}</strong> &bull; {currentUser.email || 'Pengurus'}
          </div>
        </div>
      </div>

      {/* Tabs + Global Actions */}
      <div className="filter-bar" style={{ marginBottom: 0 }}>
        <div className="filter-chips" role="tablist" aria-label="Menu Admin Registry Anggota">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'applications'}
            onClick={() => setActiveTab('applications')}
            className={`filter-chip ${activeTab === 'applications' ? 'is-active' : ''}`}
            style={{ gap: 6 }}
          >
            <ClipboardList size={15} /> Pengajuan &amp; Review ({applications.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'organizations'}
            onClick={() => setActiveTab('organizations')}
            className={`filter-chip ${activeTab === 'organizations' ? 'is-active' : ''}`}
            style={{ gap: 6 }}
          >
            <Users size={15} /> Direktori &amp; Consent ({organizations.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => setActiveTab('audit')}
            className={`filter-chip ${activeTab === 'audit' ? 'is-active' : ''}`}
            style={{ gap: 6 }}
          >
            <ShieldCheck size={15} /> Audit Log ({logs.length})
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <button
            type="button"
            onClick={refreshAllData}
            disabled={busy}
            className="btn btn-outline btn-sm"
          >
            <RefreshCw size={15} /> Segarkan
          </button>
          <a href={csvExportUrl} className="btn btn-primary btn-sm">
            <Download size={15} /> Ekspor CSV
          </a>
        </div>
      </div>

      {feedback.text && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.9rem',
            fontWeight: 600,
            background: feedback.type === 'error' ? '#fef2f2' : 'var(--green-50)',
            color: feedback.type === 'error' ? '#991b1b' : 'var(--green-700)',
            border:
              feedback.type === 'error'
                ? '1px solid #fecaca'
                : '1px solid rgba(45, 90, 12, 0.25)',
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* Search & Filter Row for Applications and Organizations */}
      {activeTab !== 'audit' && (
        <div className="fwp-card" style={{ padding: 18, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          {activeTab === 'applications' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status pengajuan"
              style={{
                minHeight: 40,
                padding: '8px 14px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--border-strong)',
                background: 'var(--surface-canvas)',
                fontSize: '0.88rem',
                color: 'var(--ink-primary)',
              }}
            >
              <option value="all">Semua Status</option>
              <option value="submitted">Diajukan (submitted)</option>
              <option value="under_review">Ditinjau (under_review)</option>
              <option value="documents_incomplete">Berkas Kurang</option>
              <option value="approved">Disetujui (approved)</option>
              <option value="rejected">Ditolak (rejected)</option>
              <option value="suspended">Ditangguhkan (suspended)</option>
              <option value="withdrawn">Dibatalkan</option>
            </select>
          )}

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Filter provinsi"
            style={{
              minHeight: 40,
              padding: '8px 14px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--border-strong)',
              background: 'var(--surface-canvas)',
              fontSize: '0.88rem',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="all">Semua Provinsi</option>
            {regionOptions.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>

          <div className="search-inline" style={{ maxWidth: 'none', flex: 1 }}>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama lembaga, kode referensi, STBPN, email, atau nomor anggota..."
              aria-label="Cari pengajuan atau organisasi"
            />
            <span
              aria-hidden="true"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: 999,
                background: 'var(--navy-800)',
                color: '#fff',
                flexShrink: 0,
              }}
            >
              <Search size={17} />
            </span>
          </div>
        </div>
      )}

      {/* Tab 1: Applications & Review */}
      {activeTab === 'applications' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 24,
            alignItems: 'start',
          }}
        >
          <div className="members-table-container">
            {filteredApplications.length === 0 ? (
              <div style={{ padding: '42px 20px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                Belum ada pengajuan yang cocok dengan filter saat ini.
              </div>
            ) : (
              <table className="members-table">
                <thead>
                  <tr>
                    <th>Lembaga &amp; Referensi</th>
                    <th>Kategori / STBPN</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredApplications.map((app) => {
                    const isSelected = selectedApplication?.id === app.id;
                    return (
                      <tr
                        key={app.id}
                        style={{
                          background: isSelected ? 'var(--green-50)' : undefined,
                        }}
                      >
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>
                            {app.displayName}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', fontFamily: 'monospace' }}>
                            {app.referenceCode}
                            {app.memberNumber ? ` • ${app.memberNumber}` : ''}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                            {app.province || '—'} &bull; {formatDateTime(app.submittedAt || app.createdAt)}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{app.tierName}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            STBPN: {app.stbpnNumber || '—'}
                          </div>
                        </td>
                        <td>
                          <StatusBadge
                            status={
                              app.verificationStatus === 'suspended' ? 'suspended' : app.status
                            }
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => selectApplication(app)}
                            className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                          >
                            Tinjau
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="fwp-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {selectedApplication ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
                      Panel Verifikasi Pengajuan
                    </div>
                    <h3 style={{ margin: '4px 0 0', fontSize: '1.25rem' }}>
                      {selectedApplication.legalName}
                    </h3>
                  </div>
                  <StatusBadge
                    status={
                      selectedApplication.verificationStatus === 'suspended'
                        ? 'suspended'
                        : selectedApplication.status
                    }
                  />
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: 12,
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-canvas)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Kode Referensi</div>
                    <strong style={{ fontFamily: 'monospace' }}>{selectedApplication.referenceCode}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Nomor Anggota</div>
                    <strong>{selectedApplication.memberNumber || 'Belum diterbitkan'}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Pimpinan / Ketua</div>
                    <strong>{selectedApplication.leaderName || '—'}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>STBPN BWI</div>
                    <strong>{selectedApplication.stbpnNumber || '—'}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Email Resmi</div>
                    <strong>{selectedApplication.officialEmail || '—'}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>HP / WhatsApp PIC</div>
                    <strong>{selectedApplication.officialPhone || '—'}</strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Wilayah</div>
                    <strong>
                      {[selectedApplication.city, selectedApplication.province]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </strong>
                  </div>
                  <div>
                    <div style={{ color: 'var(--ink-muted)' }}>Masa Berlaku</div>
                    <strong>
                      {selectedApplication.validFrom && selectedApplication.validUntil
                        ? `${selectedApplication.validFrom} s/d ${selectedApplication.validUntil}`
                        : '—'}
                    </strong>
                  </div>
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    fontSize: '0.86rem',
                    color: 'var(--ink-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={reviewPublicConsent}
                    onChange={(e) => setReviewPublicConsent(e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    Izinkan tayang di Direktori Publik Pusat Nazhir (<code>public_consent</code>)
                  </span>
                </label>

                <div>
                  <label
                    htmlFor="admin-review-notes"
                    style={{
                      display: 'block',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      color: 'var(--navy-900)',
                      marginBottom: 6,
                    }}
                  >
                    Catatan Review Sekretariat (wajib untuk Minta Berkas, Setujui, Tolak, atau Tangguhkan)
                  </label>
                  <textarea
                    id="admin-review-notes"
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Contoh: STBPN valid di BWI, akta yayasan sesuai, disetujui sebagai anggota Silver."
                    style={{
                      width: '100%',
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      fontSize: '0.9rem',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReviewAction('under_review')}
                    className="btn btn-outline btn-sm"
                  >
                    Tandai Ditinjau
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReviewAction('documents_incomplete')}
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: '#c2410c', color: '#9a3412' }}
                  >
                    <FileWarning size={15} /> Minta Kelengkapan
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReviewAction('approved')}
                    className="btn btn-accent btn-sm"
                  >
                    <CheckCircle2 size={15} /> Setujui &amp; Terbitkan Nomor
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReviewAction('rejected')}
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: '#dc2626', color: '#991b1b' }}
                  >
                    <XCircle size={15} /> Tolak
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReviewAction('suspended')}
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: '#7f1d1d', color: '#7f1d1d' }}
                  >
                    <ShieldAlert size={15} /> Tangguhkan
                  </button>
                </div>
              </>
            ) : (
              <div style={{ padding: '32px 12px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                Pilih salah satu pengajuan dari daftar untuk melakukan verifikasi dan keputusan review.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Organizations & Public Consent */}
      {activeTab === 'organizations' && (
        <div className="members-table-container">
          {filteredOrganizations.length === 0 ? (
            <div style={{ padding: '42px 20px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              Belum ada data organisasi pada registry.
            </div>
          ) : (
            <table className="members-table">
              <thead>
                <tr>
                  <th>Lembaga &amp; Badan Hukum</th>
                  <th>Nomor Anggota</th>
                  <th>STBPN &amp; Wilayah</th>
                  <th>Status Verifikasi</th>
                  <th>Consent Publik</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrganizations.map((org) => (
                  <tr key={org.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>{org.displayName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{org.legalName}</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        {org.officialEmail || '—'} &bull; Sumber: {org.dataSource}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--navy-900)' }}>
                        {org.memberNumber || '—'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {org.tierName || '—'}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                        {org.stbpnNumber || 'Non-STBPN'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {[org.city, org.province].filter(Boolean).join(', ') || '—'}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={org.verificationStatus} />
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleConsent(org)}
                        className={`btn btn-sm ${org.publicConsent ? 'btn-accent' : 'btn-outline'}`}
                      >
                        {org.publicConsent ? (
                          <>
                            <Eye size={14} /> Publik Aktif
                          </>
                        ) : (
                          <>
                            <EyeOff size={14} /> Privat
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 3: Append-Only Audit Log */}
      {activeTab === 'audit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--cyan-50)',
              border: '1px solid rgba(8, 123, 146, 0.2)',
              color: 'var(--cyan-700)',
              fontSize: '0.88rem',
              fontWeight: 600,
            }}
          >
            Catatan Audit Bersifat Append-Only: setiap pengajuan, verifikasi, penerbitan nomor anggota, dan perubahan consent direkam permanen tanpa dapat diubah atau dihapus.
          </div>

          <div className="members-table-container">
            {logs.length === 0 ? (
              <div style={{ padding: '42px 20px', textAlign: 'center', color: 'var(--ink-muted)' }}>
                Belum ada aktivitas tercatat pada audit log.
              </div>
            ) : (
              <table className="members-table">
                <thead>
                  <tr>
                    <th>Waktu (WIB)</th>
                    <th>Aktor</th>
                    <th>Aksi</th>
                    <th>Entitas</th>
                    <th>Catatan &amp; Perubahan</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem' }}>
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                          {entry.actorEmail || 'sistem'}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                          {entry.actorRole || 'staff'}
                        </div>
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 9px',
                            borderRadius: 'var(--radius-full)',
                            background: 'var(--surface-mist)',
                            fontFamily: 'monospace',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: 'var(--navy-900)',
                          }}
                        >
                          {entry.action}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.78rem', fontFamily: 'monospace' }}>
                        {entry.entityType}
                        <div style={{ color: 'var(--ink-muted)' }}>{entry.entityId.slice(0, 12)}...</div>
                      </td>
                      <td style={{ fontSize: '0.82rem' }}>
                        <div>{entry.notes || '—'}</div>
                        {(entry.beforeJson || entry.afterJson) && (
                          <details style={{ marginTop: 4, fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                              Detail JSON
                            </summary>
                            <pre style={{ marginTop: 6, whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: 'var(--surface-canvas)', padding: 8, borderRadius: 6 }}>
                              {`Before: ${entry.beforeJson || 'null'}\nAfter: ${entry.afterJson || 'null'}`}
                            </pre>
                          </details>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
