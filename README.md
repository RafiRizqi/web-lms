# RafiHub (oleh RafiLabs)

Aplikasi web Learning Management System (LMS) versi MVP untuk kelas berbasis angkatan/sekolah dengan arsitektur terpisah: **React (Vite + TypeScript + Tailwind CSS)** dan **Express.js (TypeScript + SQLite lokal)**.

## Struktur Proyek

- `backend/` : REST API Express.js, basis data SQLite lokal (`backend/data/rafihub.sqlite`), penyimpanan file lampiran lokal (`backend/uploads/`), dan data demo awal.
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
