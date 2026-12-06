import { useMemo, useState } from 'react';
import { Search, MapPin, Building2, ShieldCheck, ArrowRight, BadgeCheck } from 'lucide-react';
import { nazhirList } from '../data/nazhir';

export function toMemberSlug(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function NazhirDirectory({ initialMembers }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('Semua');

  const membersSource = useMemo(() => {
    const raw =
      Array.isArray(initialMembers) && initialMembers.length > 0 ? initialMembers : nazhirList;
    return raw.map((item) => ({
      ...item,
      slug: item.slug || toMemberSlug(item.name),
      region: item.region || 'Lainnya',
    }));
  }, [initialMembers]);

  const regions = useMemo(() => {
    const counts = new Map();
    for (const item of membersSource) {
      const reg = item.region || 'Lainnya';
      counts.set(reg, (counts.get(reg) || 0) + 1);
    }
    return [
      { label: 'Semua', count: membersSource.length },
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count })),
    ];
  }, [membersSource]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return membersSource.filter((item) => {
      const matchesRegion = selectedRegion === 'Semua' || (item.region || 'Lainnya') === selectedRegion;
      if (!matchesRegion) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.yayasan || '').toLowerCase().includes(q) ||
        (item.stbpn || '').toLowerCase().includes(q) ||
        (item.region || '').toLowerCase().includes(q) ||
        (item.city || '').toLowerCase().includes(q) ||
        (item.memberNumber || '').toLowerCase().includes(q)
      );
    });
  }, [membersSource, searchQuery, selectedRegion]);

  return (
    <div>
      <div className="filter-bar" style={{ marginBottom: 24 }}>
        <div className="filter-chips" role="tablist" aria-label="Filter wilayah nazhir">
          {regions.map((region) => {
            const active = selectedRegion === region.label;
            return (
              <button
                key={region.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedRegion(region.label)}
                className={`filter-chip ${active ? 'is-active' : ''}`}
              >
                {region.label} ({region.count})
              </button>
            );
          })}
        </div>

        <div className="search-inline">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari lembaga, yayasan, STBPN, atau provinsi..."
            aria-label="Cari lembaga nazhir"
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
            <Search size={18} />
          </span>
        </div>
      </div>

      <p style={{ fontSize: '0.9rem', color: 'var(--ink-muted)', marginBottom: 20 }}>
        Menampilkan <strong style={{ color: 'var(--navy-900)' }}>{filtered.length}</strong> dari{' '}
        <strong>{membersSource.length}</strong> lembaga tercatat (sumber data BWI STBPN &amp; Registry Resmi FWP).
      </p>

      {filtered.length === 0 ? (
        <div className="fwp-card text-center" style={{ padding: '48px 24px' }}>
          <Building2 size={40} color="var(--ink-muted)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ marginBottom: 8 }}>Lembaga tidak ditemukan</h3>
          <p style={{ marginBottom: 16 }}>
            Tidak ada lembaga yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo; pada wilayah {selectedRegion}.
          </p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setSearchQuery('');
              setSelectedRegion('Semua');
            }}
          >
            Reset Pencarian
          </button>
        </div>
      ) : (
        <div className="grid-3" style={{ gap: 18 }}>
          {filtered.map((nazhir) => {
            const detailHref = `/pusat-nazhir/${nazhir.slug}`;
            const isVerifiedRegistry =
              nazhir.source === 'registry' || nazhir.verificationStatus === 'verified';

            return (
              <article
                key={`${nazhir.id || nazhir.no || nazhir.slug}-${nazhir.name}`}
                className="fwp-card"
                style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {nazhir.stbpn ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'var(--green-50)',
                          color: 'var(--green-700)',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                        }}
                      >
                        <ShieldCheck size={13} /> STBPN {nazhir.stbpn}
                      </span>
                    ) : null}

                    {isVerifiedRegistry && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'var(--cyan-50)',
                          color: 'var(--cyan-700)',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                        }}
                      >
                        <BadgeCheck size={13} /> {nazhir.memberNumber || 'Terverifikasi FWP'}
                      </span>
                    )}
                  </div>

                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                    {nazhir.no ? `#${String(nazhir.no).padStart(2, '0')}` : 'Registry'}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.08rem', lineHeight: 1.32, margin: 0 }}>
                  <a href={detailHref} style={{ color: 'var(--navy-900)' }}>
                    {nazhir.name}
                  </a>
                </h3>

                <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', margin: 0, lineHeight: 1.5 }}>
                  {nazhir.yayasan}
                </p>

                {nazhir.tierName && (
                  <p style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--navy-700)', margin: 0 }}>
                    {nazhir.tierName}
                  </p>
                )}

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 12,
                    borderTop: '1px solid var(--surface-mist)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: 'var(--cyan-700)',
                    }}
                  >
                    <MapPin size={14} />
                    <span>{nazhir.city ? `${nazhir.city}, ${nazhir.region}` : nazhir.region}</span>
                  </span>

                  <a
                    href={detailHref}
                    className="news-card__read"
                    style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    Lihat Profil Lembaga <ArrowRight size={14} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
