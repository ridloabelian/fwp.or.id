import type { APIRoute } from 'astro';
import { members } from '../data/about';
import { programsData } from '../data/programs';

export const prerender = false;

const SITE_URL = 'https://fwp.or.id';

function toMemberSlug(name: unknown): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface SitemapEntry {
  path: string;
  changefreq: string;
  priority: string;
}

const CORE_ROUTES: SitemapEntry[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/tentang-kami', changefreq: 'monthly', priority: '0.8' },
  { path: '/tentang-kami/sejarah', changefreq: 'monthly', priority: '0.7' },
  { path: '/tentang-kami/legalitas', changefreq: 'monthly', priority: '0.7' },
  { path: '/tentang-kami/struktur', changefreq: 'monthly', priority: '0.7' },
  { path: '/program', changefreq: 'weekly', priority: '0.9' },
  { path: '/pusat-nazhir', changefreq: 'weekly', priority: '0.9' },
  { path: '/keanggotaan', changefreq: 'monthly', priority: '0.8' },
  { path: '/daftar-anggota', changefreq: 'monthly', priority: '0.8' },
  { path: '/layanan-bisnis', changefreq: 'weekly', priority: '0.9' },
  { path: '/inspirasi-studi-kasus', changefreq: 'monthly', priority: '0.7' },
  { path: '/transparansi', changefreq: 'monthly', priority: '0.8' },
  { path: '/berita', changefreq: 'daily', priority: '0.9' },
  { path: '/waqf-leaders-summit', changefreq: 'monthly', priority: '0.7' },
  { path: '/wls2026', changefreq: 'monthly', priority: '0.7' },
  { path: '/proposal-wls2026', changefreq: 'monthly', priority: '0.6' },
];

export const GET: APIRoute = async () => {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];

  const addEntry = (entry: SitemapEntry) => {
    if (seen.has(entry.path)) return;
    seen.add(entry.path);
    entries.push(entry);
  };

  for (const route of CORE_ROUTES) {
    addEntry(route);
  }

  for (const program of programsData) {
    if (program?.id) {
      addEntry({
        path: `/program/${program.id}`,
        changefreq: 'monthly',
        priority: '0.8',
      });
    }
  }

  for (const member of members) {
    const slug = toMemberSlug(member?.name);
    if (slug) {
      addEntry({
        path: `/pusat-nazhir/${slug}`,
        changefreq: 'monthly',
        priority: '0.7',
      });
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    const loc = `${SITE_URL}${entry.path}`;
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    lines.push(`    <priority>${entry.priority}</priority>`);
    lines.push('  </url>');
  }

  lines.push('</urlset>');

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
