# Daily Report Pengembangan: RafiHub (oleh RafiLabs)

- **Tanggal:** 14 Desember 2026
- **Proyek:** RafiHub (Learning Management System berbasis kelas/angkatan)
- **Brand:** RafiLabs
- **Repositori GitHub:** https://github.com/RafiRizqi/web-lms (`main`, commit `a8fbf21`)
- **Status Akhir Hari Ini:** Versi MVP selesai dibangun, lolos build produksi, lolos 21/21 uji integrasi API, aktif di lokal (`localhost:5173` & `localhost:4000`), dan sudah di-push ke GitHub.

---

## 1. Ringkasan Eksekutif (High-Level)

Hari ini kita merancang sekaligus menyelesaikan implementasi penuh versi **MVP RafiHub** dari nol hingga siap dijalankan secara lokal dan tersimpan di GitHub.

### Keputusan Produk & Desain yang Disepakati
1. **Model LMS:** Kelas berbasis angkatan/sekolah (cohort) dengan 3 peran pengguna: **Admin**, **Guru**, dan **Siswa**.
2. **Autentikasi Ramah Sekolah:** Masuk menggunakan **NIS / NIP / Username + Kata Sandi** tanpa kewajiban email aktif.
3. **Hierarki Akademik:** `Tahun Ajaran / Semester` -> `Kelas Mata Pelajaran` (jadwal rutin mingguan, daftar siswa yang bisa disalin antar kelas, kode kelas opsional) -> `Pertemuan / Sesi`.
4. **Cakupan Fitur Inti MVP:**
   - Materi pembelajaran (teks, lampiran dokumen PDF/DOCX/PPTX/gambar, tautan & embed YouTube/Drive).
   - Absensi hybrid (sesi absen mandiri berbatas waktu untuk Hadir/Izin/Sakit + alasan & lampiran bukti opsional, disertai input/edit manual oleh Guru untuk Hadir/Izin/Sakit/Alpha serta rekap persentase & ekspor CSV).
   - Tugas & penilaian (pengumpulan teks/tautan/file, deteksi otomatis label Terlambat, skor 0-100 + umpan balik, rekap nilai kelas + ekspor CSV).
   - Pengumuman sekolah & kelas, kolom diskusi/komentar pada materi & tugas, serta notifikasi in-app (lonceng).
   - Manajemen akun Admin (CRUD manual, reset kata sandi, impor massal CSV) beserta data demo siap pakai.
5. **Arsitektur & Tampilan:** Frontend terpisah **React + Vite + TypeScript + Tailwind CSS**, Backend terpisah **Express.js + TypeScript + SQLite lokal (`node:sqlite`)**, antarmuka Bahasa Indonesia fokus Light Mode dengan identitas warna Deep Slate Navy (`#1B365D`) dan aksen tunggal Academic Teal (`#0F766E`).

---

## 2. Rincian Pekerjaan Teknis (Low-Level)

| Fase | Aktivitas Utama | Output Utama | Status |
|---|---|---|---|
| 1. Discovery & Blueprint | Penyusunan spesifikasi, skema 13 tabel, kontrak REST API, dan arah desain visual | `BLUEPRINT.md` | Selesai |
| 2. Backend Core & DB | Koneksi SQLite (`node:sqlite`, WAL + FK aktif), skema relasional 13 tabel + 10 indeks, data seed otomatis | `backend/src/db/*` | Selesai |
| 3. Backend API & Keamanan | Auth JWT + bcrypt, RBAC middleware, upload Multer tervalidasi (maks 10 MB), download file terautentikasi, parser/generator CSV, helper notifikasi otomatis | `backend/src/middleware/*`, `backend/src/routes/*`, `backend/src/utils/*` | Selesai |
| 4. Frontend Design System | Token warna WCAG AA, tipografi `Plus Jakarta Sans` + `IBM Plex Mono`, komponen native `<dialog>` modal & drawer mobile, tablist aksesibel, tabel `@container` responsif | `frontend/src/styles/tokens.css`, `frontend/src/components/*` | Selesai |
| 5. Halaman Aplikasi (3 Peran) | 9 halaman penuh: Login, Beranda (berbeda per peran), Daftar Kelas, Ruang Kelas (5 tab), Rekap Nilai, Pengumuman, Profil, Kelola Pengguna + Impor CSV, Semester & Kelas | `frontend/src/pages/*`, `frontend/src/App.tsx` | Selesai |
| 6. Real-Time SSE | Implementasi broker SSE (`backend/src/utils/realtime.ts`, `GET /api/events`) dan klien `EventSource` (`frontend/src/lib/realtime.ts`) untuk pembaruan langsung notifikasi, absensi, tugas/nilai, materi, pengumuman, dan komentar | `backend/src/utils/realtime.ts`, `frontend/src/lib/realtime.ts` | Selesai |
| 8. Audit & Hardening | Perbaikan seluruh 19 temuan audit: `JWT_SECRET` produksi di Vercel, migrasi ke cookie `HttpOnly` + pencabutan sesi (`token_version`), rate limiter, proteksi formula CSV, guard pre-multer & pembersihan file yatim, upgrade `multer@2.x`, CORS & security headers, batch query N+1, dialog konfirmasi hapus, sinkronisasi tab URL & zona waktu lokal | `backend/src/*`, `frontend/src/*`, `package.json` | Selesai |

### Statistik Kode Sumber Terukur
- **Backend (`backend/src`):** 16 file TypeScript, 3.172 baris kode.
- **Frontend (`frontend/src`):** 20 file TypeScript/TSX/CSS, 6.971 baris kode.
- **Total Kode Aplikasi:** 36 file, 10.143 baris kode (di luar `package-lock.json`, `BLUEPRINT.md`, dan `README.md`).

---

## 3. Hasil Verifikasi & Kualitas

### Build Produksi
- **Backend (`npm.cmd run build` / `tsc`):** Lulus tanpa error (exit code 0).
- **Frontend (`npm.cmd run build` / `tsc --noEmit && vite build`):** Lulus tanpa error dalam 1,42 detik (`dist/assets/index-*.js` 404,97 kB / gzip 113,20 kB, `dist/assets/index-*.css` 30,82 kB / gzip 6,97 kB).

### Uji Integrasi API End-to-End (21/21 Lulus)
1. Kesehatan API (`GET /api/health`) & proxy Vite (`http://localhost:5173/api/health`).
2. Penolakan kredensial salah (`401`) dan proteksi RBAC siswa terhadap endpoint Admin (`403`).
3. Login 3 peran (Admin `admin`, Guru `NIP198501`, Siswa `NIS202604` tanpa email).
4. Ringkasan angka riil SQLite pada dashboard Admin.
5. Impor CSV akun (membuat akun valid sekaligus melaporkan baris duplikat secara akurat).
6. Siswa bergabung ke kelas via Kode Kelas (`INF10A`).
7. Guru mengunggah materi beserta file PDF dan siswa terdaftar mengunduhnya melalui endpoint terautentikasi.
8. Siswa mengirim absensi mandiri (`Izin` + alasan + lampiran bukti), Guru mengubah status manual (`Hadir`), dan ekspor rekap absensi CSV.
9. Siswa mengumpulkan tugas melewati tenggat (tercatat `is_late = 1`), Guru menilai skor 0-100 + umpan balik, notifikasi in-app (`grade_posted`) otomatis masuk ke akun siswa, dan ekspor matriks rekap nilai CSV.
10. Penambahan dan penghapusan komentar diskusi pada materi.

### Uji Hardening & Keamanan (11/11 Lulus via Proxy Vite)
- Cookie `HttpOnly` + `SameSite=Lax`, penolakan `?token=` (`401`), pencabutan JWT lama setelah reset password (`401`), rate limiting login (`429`), proteksi formula CSV, guard pre-multer (0 file yatim saat `403`), validasi MIME spoofed (`400`), security headers (`nosniff`, `DENY`), dan streaming SSE via cookie semuanya lulus.
- `npm audit` pada root, `backend/`, dan `frontend/` melaporkan 0 kerentanan dengan `multer@2.x` dan `package-lock.json` root terpasang.

### Audit Kualitas UI (Antislop + Modern Web Guidance)
- 0 karakter em dash (U+2014) di seluruh kode sumber frontend & backend.
- Seluruh pasangan warna teks memenuhi rasio kontras WCAG AA minimal 4.5:1.
- Modal, drawer mobile, tab, form, dan tabel menerapkan elemen HTML semantik modern.

---

## 4. Kendala & Catatan Terbuka

1. **Uji Klik Otomatis Chrome DevTools:** Subagent browser belum dapat menempel ke Google Chrome lokal karena fitur remote debugging Chrome belum diaktifkan (`DevToolsActivePort` belum tersedia). Verifikasi dilakukan lewat build produksi, 21 uji integrasi API live, dan inspeksi kode menyeluruh.
2. **Lingkungan PowerShell Windows:** Kebijakan eksekusi skrip memblokir `npm.ps1` / `npx.ps1`, sehingga seluruh perintah terminal menggunakan `npm.cmd` dan `npx.cmd`.
3. **Peringatan Multer 1.x:** `npm install` di backend mencatat `multer@1.4.5-lts.2` berstatus deprecated; direkomendasikan migrasi ke `multer@2.x` pada iterasi berikutnya.

---

## 5. Rencana Tahap Berikutnya (Next Steps)

1. Menjalankan uji klik langsung di Chrome (desktop & mobile 375px) setelah remote debugging diaktifkan atau melalui QA manual pengguna.
2. Upgrade `multer` ke v2.x serta menambahkan rate limiting login (`express-rate-limit`) dan validasi skema request terpusat (misalnya `zod`) sebelum deployment publik.
3. Menyiapkan target fase pasca-MVP (jika dibutuhkan): kuis pilihan ganda otomatis, migrasi database ke PostgreSQL, dan penyimpanan file ke S3/Cloudflare R2.
