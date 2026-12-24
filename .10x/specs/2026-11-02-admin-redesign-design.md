# Spec — Redesign admin studio (PR 1: fondasi, shell, Ringkasan, Projects)

**Tanggal:** 2026-11-02 · **Feature:** `admin-redesign` · **Status:** disetujui pemilik (mockup Midnight studio)

## Keputusan dari brainstorm
- Arah visual: **Midnight studio** (gelap) sebagai bawaan + toggle ke **Paper editorial** (terang, senada situs publik).
- Bertahap: **PR 1** fondasi + shell + halaman Ringkasan baru + Projects; **PR 2** SEO, Media, Pengaturan, form project, Login.
- Grafik Ringkasan: tren klik 30 hari, top 5 project, kesehatan SEO, komposisi kategori (+ sparkline di kartu).

## Sistem desain
- **Token** `--a-*` di `.admin-root[data-theme]` (`assets/css/admin.css`, hanya dimuat layout admin): `bg, surface, surface-2, border, border-strong, text, text-2, muted`, dan peran `accent` (ungu), `cyan` (sukses/demo), `amber` (peringatan), `rose` (masalah) masing-masing dengan `-text` dan `-soft`. Diekspos ke Tailwind lewat `@theme inline` (`bg-a-surface`, `text-a-text-2`, …).
- **Remap warna lama** di mode gelap (`--color-white/ink/paper/mute/signal`, `emerald/amber/rose-*`, `.field`) supaya halaman yang belum didesain ulang (PR 2) tetap terbaca.
- **Tipografi**: Inter Tight (UI, sudah self-host) + Instrument Serif (angka besar & aksen italic). Mono sistem hanya untuk data (slug, kode). Sentence case; tanpa uppercase-tracking di label utama. `useAdminFonts` (Fontshare/Google) tidak lagi dipakai layout.
- **Komponen** (`components/admin/ui/`): `ABadge` (tone: neutral/accent/success/warning/danger; tint + titik), `ACard`, `AStat` (label, nilai serif, delta, slot grafik), `AButton` (primary/secondary/ghost).
- **Grafik** (`components/admin/charts/`, SVG murni, tanpa library): `ASparkline`, `AAreaChart` (2 seri), `ABarList`, `ADonut`, `AStackedBar`. Semua punya `aria-label`/teks alternatif.
- **Toggle tema**: tombol di sidebar & topbar; disimpan di `localStorage` (`admin-theme`), bawaan gelap; menghormati `prefers-reduced-motion` untuk transisi.

## Halaman
1. **Shell** (`layouts/admin.vue`): sidebar (brand "Hygione *studio*", nav: Ringkasan, Projects, SEO, Media, Pengaturan; tautan publik; profil + keluar; toggle tema), topbar (breadcrumb, pencarian ⌘K), drawer mobile.
2. **Ringkasan** (`/admin`, menggantikan redirect): sapaan + tanggal; 4 stat (klik demo 30h + sparkline, klik repo 30h + sparkline, published/total, rata-rata SEO + bar); tren klik 30 hari (area); top 5 project (bar); kesehatan SEO (donut A/B/C + 3 project dengan skor terendah); komposisi kategori (stacked bar); daftar project terbaru diperbarui.
3. **Projects**: header & stat cards memakai `AStat`; toolbar & filter ber-token; tabel/grid/list memakai `ABadge` (status, grade SEO), kolom klik; aksi ghost.

## Data
- Migration `202611020009_project_click_daily.sql`: `project_click_daily(p_days int default 30)` → `day date, demo bigint, repo bigint` (generate_series, termasuk hari kosong), SECURITY INVOKER, grant `authenticated`, revoke `anon`; plus `revoke execute on project_click_stats from anon` (hardening).
- Tanpa migration: grafik tren & sparkline menampilkan status kosong yang menjelaskan, halaman tetap jalan.

## Testing
- Vitest: helper agregasi untuk grafik (`utils/admin-stats.ts`: grade SEO, komposisi kategori, path SVG).
- Visual: headless Chrome screenshot `/admin/login` (shell tidak bisa tanpa login) — verifikasi penuh halaman berlogin oleh pemilik di preview; typecheck + build.

## Di luar scope PR 1
SEO center, Media, Pengaturan, form project, Login (dapat remap gelap otomatis, desain ulang di PR 2).

## PR 2 — selesai (2026-12-22)
- **Primitif bersama** di `assets/css/admin.css`: `.a-page`, `.a-title` (aksen serif `<em>`), `.a-btn` (primary/ghost/quiet/danger), `.a-input`, `.a-field`, `.a-tabs`, `.a-seg`, `.a-chip`, `.a-switch`, `.a-alert`, `.a-drop`, `.a-table`, `.a-prose`. Menggantikan rencana `ACard`/`AButton` sebagai komponen; kelas lebih ringan dan dipakai lintas halaman.
- **`.a-scope[data-theme]`**: scope token untuk overlay yang di-teleport ke `body` (modal, command palette, lightbox Media).
- Login, form project (tab Informasi/Media/Case study/SEO + `?tab=` deep link), Project baru/Edit, SEO, Media, Pengaturan, modal, toast, dan command palette memakai token.
- Jembatan remap warna lama dihapus; `useAdminFonts` dihapus dan CSP font/style kini hanya `'self'`.
- Perbaikan: command palette tidak lagi memblokir setup dengan `await` (sebelumnya `open()` tidak ter-expose); lightbox Media memutar video; tautan "Lihat halaman publik" hanya untuk project published.
