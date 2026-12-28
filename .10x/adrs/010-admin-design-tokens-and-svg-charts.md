# ADR-010: Token tema admin + grafik SVG tanpa library

**Status:** Accepted
**Date:** 2026-11-02
**Feature:** admin-redesign
**Author:** 10x-Team (Architect + Staff Engineer)

## Context
Admin memakai warna hardcode per elemen (`bg-emerald-50`, `text-[#8a8478]`, …), `font-mono` uppercase di ±200 tempat, tanpa mode gelap/terang dan tanpa grafik. Pemilik ingin tema Midnight studio + toggle Paper editorial, badge yang lebih lembut, dan grafik ringkasan. Redesign dibagi 2 PR, jadi halaman yang belum disentuh harus tetap layak di tema baru.

## Decision
1. Token CSS `--a-*` per tema di `.admin-root[data-theme]`, diekspos ke Tailwind via `@theme inline`; CSS admin dimuat hanya oleh layout admin (tidak masuk bundle publik).
2. Di tema gelap, variabel warna Tailwind yang dipakai halaman lama (`--color-white/ink/paper/mute/signal`, ramp `emerald/amber/rose`) dipetakan ulang di dalam scope admin, sehingga halaman PR 2 otomatis terbaca.
3. Grafik ditulis sebagai komponen Vue + SVG murni.
4. Font admin = font situs publik (Inter Tight + Instrument Serif, self-host via @nuxt/fonts); layout berhenti memuat Fontshare/Google.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|-------------|------|------|---------|
| Chart.js / ECharts | Fitur lengkap, interaktif | +60–300 KB JS, butuh `unsafe-eval`/style handling, tema harus disinkronkan manual | Grafik yang dibutuhkan sederhana |
| Tailwind `dark:` variant per kelas | Standar Tailwind | Harus menyentuh setiap kelas di 11 file sekaligus; PR 2 halaman tak terbaca di gelap | Tidak cocok dengan rilis bertahap |
| Dua stylesheet tema terpisah | Isolasi penuh | Duplikasi, sulit dirawat | Token lebih sederhana |

## Consequences
### Positive
- Satu atribut `data-theme` mengganti seluruh admin; komponen baru konsisten; bundle tetap kecil; CSP tidak berubah.
### Negative
- Remap warna lama adalah jembatan sementara; halaman PR 2 di mode gelap "terbalik" otomatis, bukan didesain — dihapus setelah PR 2.
### Risks
- Teks `text-white` di atas warna cerah bisa kehilangan kontras di mode gelap sebelum PR 2 — diperiksa visual per halaman.

## Update 2026-12-22
PR 2 selesai: semua halaman admin memakai token `--a-*`, jadi remap warna lama (keputusan 2) sudah dihapus. Overlay yang di-teleport memakai `.a-scope[data-theme]`. Font admin sepenuhnya self-host, sehingga CSP `style-src`/`font-src` tidak lagi mengizinkan Fontshare/Google.
