# Portal Resmi Forum Wakaf Produktif (`fwp.or.id`)

Portal web resmi **Perkumpulan Forum Wakaf Produktif (FWP)** (`AHU-0010589.AH.01.07.TAHUN 2018`, Kemenkumham RI) — wadah kolaborasi nasional bagi lembaga nazhir wakaf uang terdaftar Badan Wakaf Indonesia (BWI) dan mitra strategis ekosistem perwakafan Indonesia.

---

## Arsitektur & Tech Stack

- **Framework & SSR:** **Astro 7** (`output: "server"`) + **React 19 Islands** (`@astrojs/react`) yang berjalan di atas **Cloudflare Workers** (`@astrojs/cloudflare`).
- **CMS Redaksi:** **EmDash CMS** (`emdash@1.5.0` + `@emdash-cms/cloudflare@1.5.0`) pada `/admin` (`/_emdash/admin`) untuk manajemen berita/publikasi, halaman dinamis, kategori/tag, media library, preview draf, Passkey auth, serta SEO & JSON-LD (`<EmDashHead>`).
- **Cloudflare Workers Bindings (`wrangler.jsonc` & `src/worker.ts`):**
  - **D1 (`DB` → `fwp-or-id-db`):** Basis data SQLite serverless untuk konten/taksonomi/pengguna EmDash serta tabel operasional Member Registry, kemitraan, dan analitik bebas PII.
  - **R2 (`MEDIA` → `fwp-or-id-media`):** Penyimpanan objek untuk foto dan aset media redaksi.
  - **KV (`SESSION`):** Penyimpanan sesi autentikasi admin/pengurus.
  - **Cloudflare Images (`IMAGES`):** Pemrosesan dan optimasi gambar di edge.
  - **Durable Objects (`EMDASH_ROOMS` → `EmDashRoom` / `EmDashRoomSite`):** Sinkronisasi ruang penyuntingan kolaboratif dan scheduled worker (`createScheduledHandler`).
- **Member Registry & Ekosistem:**
  - Direktori 49 lembaga nazhir wakaf uang berizin STBPN BWI (`src/data/about.js`, `src/data/nazhir.js`, `/pusat-nazhir`).
  - Sistem **Member Registry** (`/keanggotaan`, `/daftar-anggota`, `/admin/anggota`) dengan skema migrasi **Cloudflare D1** (`d1/migrations/`) dan **PostgreSQL/Supabase** (`supabase/migrations/` + `src/lib/supabase.js`) untuk pengajuan anggota, verifikasi sekretariat, audit log, dan publikasi direktori terverifikasi.
- **Styling & UI:** **Vanilla CSS3** design tokens (`src/styles/tokens.css`, `src/styles/global.css`, `src/styles/prose.css`) **tanpa TailwindCSS**, dipadukan dengan `framer-motion` dan `lucide-react` pada React islands.
- **Bundle Optimization:** `astro.config.mjs` menggunakan Vite 8 / Rolldown `codeSplitting` untuk memisahkan `react-vendor`, `motion-vendor`, `icons-vendor` (`lucide-react` untuk halaman publik), serta chunk khusus admin EmDash (`emdash-icons`, `emdash-editor`, `emdash-ui`) agar bundel publik tetap ringan.

---

## Struktur Direktori

```text
.
├── .github/workflows/
│   └── pages.yml             # CI/CD GitHub Actions (verify + deploy ke Cloudflare Workers)
├── d1/
│   └── migrations/           # Skema migrasi SQLite Cloudflare D1 (tabel operasional fwp_*)
├── docs/                     # PRD, ERD, kebijakan keanggotaan, design system & proposal WLS 2026
├── public/                   # Aset statis publik (logo, foto kegiatan, dokumen)
├── seed/
│   └── seed.json             # Skema koleksi, taksonomi & konten awal EmDash CMS
├── src/
│   ├── components/           # Komponen Astro (Navbar, Footer, PageHero) & React 19 Islands
│   ├── data/                 # Data acuan (49 nazhir BWI, prospektus, program, regulasi, berita)
│   ├── layouts/              # BaseLayout.astro (meta SEO, JSON-LD, skip-link, floating CMS bar)
│   ├── lib/                  # Layer akses CMS (articles.ts), klien Supabase, & helper backend
│   ├── pages/                # Rute halaman SSR Astro, portal berita, pusat nazhir, & API routes
│   ├── styles/               # Vanilla CSS3 tokens, global styles & prose styles
│   ├── live.config.ts        # Definisi koleksi live EmDash CMS
│   └── worker.ts             # Entrypoint Cloudflare Worker (handler + Durable Objects + cron)
├── supabase/
│   ├── migrations/           # Skema PostgreSQL & kebijakan view/RLS Member Registry
│   ├── config.toml
│   └── seed.sql
├── astro.config.mjs          # Konfigurasi Astro 7, adapter Cloudflare, EmDash & Rolldown chunking
├── eslint.config.js          # Konfigurasi ESLint v9 untuk src/**/*.{js,jsx}
├── tsconfig.json             # Konfigurasi TypeScript + @cloudflare/workers-types
└── wrangler.jsonc            # Binding D1, R2, KV, Images, Durable Objects & routing fwp.or.id
```

---

## Pengembangan Lokal & Perintah

Siapkan environment lokal melalui `.dev.vars` atau `.env` (keduanya diabaikan oleh `.gitignore`; jangan pernah menyertakan file kredensial ke Git).

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan lokal (Astro + EmDash)
npm run dev

# 3. Pemeriksaan kualitas kode, tipe, dan validasi seed CMS
npm run lint
npm run typecheck
npx emdash seed seed/seed.json --validate

# 4. Build bundle produksi SSR Worker & aset klien
npm run build

# 5. Pratinjau build produksi secara lokal
npm run preview

# 6. Deploy ke Cloudflare Workers (manual)
npx wrangler deploy
```

> **Catatan:** Skrip `npm run deploy` menjalankan `astro build && wrangler deploy` secara berurutan. Pastikan variabel `.env*`, `.dev.vars`, `.wrangler/`, `.astro/`, `.emdash/`, `data.db*`, `uploads/`, `dist/`, dan `node_modules` tetap berada di luar kontrol versi (`.gitignore`).

---

## CI/CD & Pengaturan GitHub Secrets (`main`)

Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) memisahkan pipeline menjadi dua job:

1. **`verify`** — berjalan pada setiap `push` dan `pull_request` ke branch `main` atau `master`:
   - Menjalankan `npm ci`, `npm run lint`, `npm run typecheck`, `npx emdash seed seed/seed.json --validate`, dan `npm run build`.
2. **`deploy`** — bergantung pada `verify` (`needs: verify`) dan hanya berjalan pada `push` ke branch `main`:
   - Membangun Worker produksi dan men-deploy dengan `npx wrangler deploy`.

### Konfigurasi GitHub Repository Secrets

Buka **Settings → Secrets and variables → Actions → Repository secrets** di repositori GitHub Anda dan tambahkan:

| Secret Name | Status | Keterangan |
| :--- | :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | **Wajib untuk auto-deploy** | API Token Cloudflare dengan akses **Workers Scripts (Edit)**, **D1**, **R2**, dan **KV**. Jika belum dikonfigurasi, job `deploy` akan menampilkan peringatan (`::warning::`) dan melewati proses deploy tanpa menggagalkan build. |
| `CF_ACCOUNT_ID` | **Opsional** | Account ID Cloudflare. Jika dikosongkan, workflow me-`unset` `CLOUDFLARE_ACCOUNT_ID` agar Wrangler membaca `account_id` bawaan di `wrangler.jsonc`. |

---

## Panduan Admin & Pengurus Mengelola Artikel (EmDash CMS)

Agar pengurus atau tim redaksi dapat mengunggah artikel baru maupun memperbarui berita secara langsung tanpa menyentuh kode:

### 1. Pengaturan Awal (Hanya Dilakukan 1 Kali oleh Super Admin)
1. Buka browser dan kunjungi **`https://fwp.or.id/admin`** (otomatis diarahkan ke Setup Wizard `/_emdash/admin/setup`).
2. Daftarkan akun Admin pertama menggunakan **Passkey** (sidik jari/FaceID/Windows Hello/perangkat pengelola sandi) dan email resmi admin.
3. Pada langkah impor data awal (*Starter / Sample Content*), **biarkan opsi seed aktif** agar berita historis FWP, daftar kategori, tag, serta tim penulis awal otomatis masuk ke database D1.
4. Selesaikan wizard untuk masuk ke dashboard **FWP Redaksi & CMS**.

### 2. Mengundang Anggota Pengurus / Tim Redaksi
1. Di dalam dashboard **`https://fwp.or.id/admin`**, buka menu **Users / Pengaturan Pengguna**.
2. Klik **Invite User**, masukkan nama dan email pengurus terkait, lalu pilih peran:
   - **Editor:** dapat membuat, menyunting, menjadwalkan, dan mempublikasikan semua artikel serta mengelola media.
   - **Author:** dapat menulis draf, mengunggah gambar, dan mengelola artikel miliknya sendiri.
3. Pengurus penerima undangan cukup membuka tautan undangan tersebut dan mengaktifkan **Passkey** di perangkat masing-masing.

### 3. Mengunggah & Mempublikasikan Artikel Baru
1. Buka dashboard `/admin` → pilih koleksi **Berita & Artikel**.
2. Klik **New Artikel** lalu lengkapi kolom redaksi:
   - **Judul Artikel:** judul utama berita/rilis (slug URL `/berita/{slug}` terbentuk otomatis).
   - **Foto Utama:** unggah gambar sampul (tersimpan otomatis ke Cloudflare R2) serta isi teks alternatif (`alt`) untuk aksesibilitas dan SEO.
   - **Ringkasan Singkat:** cuplikan 1–2 kalimat yang tampil pada kartu beranda, daftar `/berita`, dan meta deskripsi.
   - **Tanggal Tayang & Kota/Lokasi:** tanggal rilis berita dan lokasi kegiatan.
   - **Kategori & Tag:** pilih kategori utama (`Kegiatan & Konsolidasi`, `Siaran Pers`, `Event & Summit`, `Sinergi & Kemitraan`, `Opini & Edukasi`) dan tag terkait.
   - **Isi Artikel:** editor blok teks kaya (*Portable Text*) yang mendukung subjudul, kutipan tokoh, tautan, daftar poin, maupun gambar sisipan.
   - **Liputan Media Terkait (opsional):** daftar nama media dan tautan berita eksternal apabila kegiatan diliput media massa.
3. Klik **Preview** untuk meninjau tampilan sebelum terbit, atau klik **Publish** agar artikel langsung tampil di halaman utama, `/berita`, serta indeks `/sitemap.xml`.
