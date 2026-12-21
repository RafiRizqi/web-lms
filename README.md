# RafiHub (oleh RafiLabs)

Aplikasi web Learning Management System (LMS) untuk kelas berbasis angkatan/sekolah dengan arsitektur terpisah: **React (Vite + TypeScript + Tailwind CSS)** dan **Express.js (TypeScript)** yang mendukung **Neon Postgres / SQLite lokal** serta **Vercel Blob privat / penyimpanan lokal**.

## Fitur Utama

- Manajemen semester, kelas, jadwal, materi, diskusi, absensi mandiri & manual, serta tugas.
- **Modul Kuis Online:** editor soal PG/Esai + gambar privat, impor massal CSV, timer sinkron server, auto-save, acak soal/opsi, auto-grading PG, dan penilaian esai manual.
- **Rapor Digital & Analitik:** pembobotan nilai fleksibel per kelas (default Tugas 40%, Kuis 40%, Kehadiran 20%, KKM 75) dengan normalisasi otomatis, deteksi siswa perlu perhatian, catatan rapor guru, grafik progres mapel, dan cetak PDF resmi (`@media print`).
- **Progres Belajar & Alur Kerja Guru:** toggle "Selesai Dipelajari" pada materi dengan laporan pembaca untuk Guru, salin Materi/Tugas/Kuis ke banyak kelas sekaligus (berbagi lampiran aman), dan alur "Minta Revisi" pada penilaian tugas.

## Struktur Proyek

- `backend/` : REST API Express.js, basis data Neon Postgres (produksi) / SQLite lokal (`backend/data/rafihub.sqlite`), penyimpanan file Vercel Blob privat (produksi) / lokal (`backend/uploads/`), dan data demo awal.
- `frontend/` : Aplikasi React + Vite + TypeScript + Tailwind CSS yang terhubung ke backend melalui proxy `/api`.
- `BLUEPRINT.md` : Cetak biru arsitektur, skema basis data, kontrak API, dan arah desain visual.

## Menjalankan Aplikasi Secara Lokal

### 1. Jalankan Backend (Port 4000)

```powershell
cd c:\Website\LMS\backend
npm.cmd install
npm.cmd run build
npm.cmd start
```

Untuk mode pengembangan dengan auto-reload:

```powershell
npm.cmd run dev
```

### 2. Jalankan Frontend (Port 5173)

Buka terminal baru:

```powershell
cd c:\Website\LMS\frontend
npm.cmd install
npm.cmd run dev
```

Buka `http://localhost:5173` di browser.

## Akun Demo Bawaan

Saat pertama kali dijalankan, database otomatis terisi data contoh untuk 3 peran:

| Peran | NIS / NIP / Username | Kata Sandi |
|---|---|---|
| Admin | `admin` | `admin123` |
| Guru (Matematika) | `NIP198501` | `guru123` |
| Guru (Informatika) | `NIP198802` | `guru123` |
| Siswa | `NIS202601` (juga `NIS202602`, `NIS202603`, `NIS202604`) | `siswa123` |
