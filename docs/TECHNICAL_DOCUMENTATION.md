# Dokumentasi Teknis High-Level & Low-Level: RafiHub (oleh RafiLabs)

Dokumen ini menjadi referensi arsitektur tingkat tinggi (High-Level Design) dan detail implementasi tingkat rendah (Low-Level Design) untuk proyek **RafiHub** di repositori `RafiRizqi/web-lms`.

---

## Bagian A: Dokumentasi High-Level (HLD)

### 1. Tujuan & Batasan Sistem
**RafiHub** adalah aplikasi web Learning Management System (LMS) untuk sekolah dan kelas berbasis angkatan (cohort). Sistem dirancang agar berjalan lokal tanpa ketergantungan layanan cloud pada tahap MVP, dengan pemisahan penuh antara lapisan antarmuka (SPA React) dan lapisan layanan/data (REST API Express + SQLite).

### 2. Arsitektur Sistem

```mermaid
flowchart LR
    Browser["Browser Pengguna (Desktop & HP)"]
    Vite["Frontend React + Vite (Port 5173)"]
    Express["Backend REST API Express.js (Port 4000)"]
    SQLite["Database Lokal SQLite (backend/data/rafihub.sqlite)"]
    Disk["Penyimpanan File Lokal (backend/uploads/)"]

    Browser -->|"HTTP / SPA Routing & SSE"| Vite
    Vite -->|"Proxy /api/* & /api/events"| Express
    Express -->|"node:sqlite (WAL + FK)"| SQLite
    Express -->|"Multer Upload & Auth Download"| Disk
```

### 3. Model Peran & Kewenangan (RBAC Matrix)

| Kapabilitas | Admin | Guru | Siswa |
|---|:---:|:---:|:---:|
| Masuk via NIS/NIP/Username + Kata Sandi | Ya | Ya | Ya |
| Kelola akun pengguna (CRUD, reset sandi, impor CSV) | Ya | Tidak | Tidak |
| Kelola Tahun Ajaran/Semester & Kelas + Jadwal | Ya | Tidak | Tidak |
| Assign siswa ke kelas & salin daftar siswa antar kelas | Ya | Tidak | Tidak |
| Atur Kode Kelas (aktif/nonaktif, acak kode) | Ya | Ya (kelas sendiri) | Tidak |
| Gabung kelas mandiri via Kode Kelas | Tidak | Tidak | Ya |
| Kelola Pertemuan/Sesi & Materi (teks, file, tautan) | Ya | Ya (kelas sendiri) | Baca/Unduh |
| Buka/tutup sesi absensi mandiri & input absensi manual | Ya | Ya (kelas sendiri) | Tidak |
| Kirim absensi mandiri (Hadir/Izin/Sakit + bukti) | Tidak | Tidak | Ya (saat dibuka) |
| Buat tugas, periksa pengumpulan, nilai 0-100 & ekspor CSV | Ya | Ya (kelas sendiri) | Tidak |
| Kumpulkan tugas (teks/tautan/file) & lihat nilai/feedback | Tidak | Tidak | Ya |
| Pengumuman Sekolah | Ya | Baca | Baca |
| Pengumuman Kelas | Ya | Ya (kelas sendiri) | Baca |
| Diskusi materi/tugas & notifikasi in-app | Ya | Ya | Ya |

### 4. Alur Data Utama (Autentikasi & Penilaian Tugas)

```mermaid
sequenceDiagram
    participant S as Siswa (React)
    participant G as Guru (React)
    participant API as Express API
    participant DB as SQLite

    S->>API: POST /api/auth/login (identifier + password)
    API->>DB: Verifikasi hash bcrypt & is_active
    API-->>S: JWT (7 hari) + profil user

    S->>API: POST /api/assignments/:id/submit (multipart)
    API->>DB: Simpan submission & hitung is_late vs due_at
    API-->>S: Konfirmasi (Tepat Waktu / Terlambat)

    G->>API: PATCH /api/submissions/:id/grade (score, feedback)
    API->>DB: Update skor + INSERT notifikasi grade_posted
    API-->>G: Data submission ternilai

    S->>API: GET /api/notifications
    API->>DB: Ambil notifikasi belum dibaca
    API-->>S: Daftar notifikasi untuk ikon lonceng
```

---

## Bagian B: Dokumentasi Low-Level (LLD)

### 1. Lapisan Basis Data (`backend/src/db/`)

- **Engine:** `node:sqlite` (`DatabaseSync`) bawaan Node.js v26.14.0, tanpa kompilasi native C++ di Windows.
- **Konfigurasi Koneksi (`connection.ts`):**
  - `PRAGMA journal_mode = WAL;` untuk membaca/menulis bersamaan secara aman.
  - `PRAGMA foreign_keys = ON;` untuk menjamin integritas referensial dan penghapusan berantai (`ON DELETE CASCADE`).
  - Helper eksekusi: `queryAll`, `queryOne`, `execute`, dan `runTransaction` (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`).

#### Daftar 13 Tabel & Aturan Kunci (`schema.ts`)
1. `users`: `id`, `identifier` (`UNIQUE COLLATE NOCASE`), `full_name`, `role` (`admin`|`teacher`|`student`), `email` (nullable), `password_hash`, `is_active`, `created_at`.
2. `academic_terms`: `id`, `name` (`UNIQUE`), `start_date`, `end_date`, `is_active`, `created_at`.
3. `classes`: `id`, `term_id` (FK -> `academic_terms`), `name`, `subject`, `description`, `teacher_id` (FK -> `users`), `join_code` (`UNIQUE COLLATE NOCASE`), `join_code_enabled`, `created_at`.
4. `class_schedules`: `id`, `class_id` (FK CASCADE), `day_of_week` (1..7), `start_time`, `end_time`, `room`.
5. `class_enrollments`: `id`, `class_id` (FK CASCADE), `student_id` (FK CASCADE), `enrolled_at`, `UNIQUE(class_id, student_id)`.
6. `sessions`: `id`, `class_id` (FK CASCADE), `meeting_number`, `title`, `session_date`, `summary`, `attendance_open`, `attendance_closes_at`, `created_at`.
7. `materials`: `id`, `session_id` (FK CASCADE), `class_id` (FK CASCADE), `title`, `content`, `file_path`, `file_name`, `file_mime`, `external_url`, `created_by`, `created_at`.
8. `attendance_records`: `id`, `session_id` (FK CASCADE), `student_id` (FK CASCADE), `status` (`hadir`|`izin`|`sakit`|`alpha`), `note`, `attachment_path`, `attachment_name`, `marked_by`, `marked_via` (`self`|`teacher`), `updated_at`, `UNIQUE(session_id, student_id)`.
9. `assignments`: `id`, `class_id` (FK CASCADE), `session_id` (FK SET NULL), `title`, `instructions`, `attachment_path`, `attachment_name`, `due_at`, `max_score`, `created_by`, `created_at`.
10. `submissions`: `id`, `assignment_id` (FK CASCADE), `student_id` (FK CASCADE), `text_answer`, `link_url`, `file_path`, `file_name`, `submitted_at`, `is_late`, `score`, `feedback`, `graded_by`, `graded_at`, `UNIQUE(assignment_id, student_id)`.
11. `announcements`: `id`, `scope` (`school`|`class`), `class_id` (FK CASCADE), `title`, `body`, `created_by`, `created_at`.
12. `comments`: `id`, `target_type` (`material`|`assignment`), `target_id`, `user_id` (FK CASCADE), `body`, `created_at`.
13. `notifications`: `id`, `user_id` (FK CASCADE), `type` (`assignment_new`|`attendance_open`|`grade_posted`|`announcement`|`comment`), `title`, `message`, `link_url`, `is_read`, `created_at`.

#### Indeks Database
Terpasang 10 indeks pada kolom pencarian dan relasi utama: `classes(term_id)`, `classes(teacher_id)`, `class_enrollments(student_id)`, `sessions(class_id)`, `materials(session_id)`, `attendance_records(session_id)`, `assignments(class_id)`, `submissions(assignment_id)`, `comments(target_type, target_id)`, dan `notifications(user_id, is_read)`.

---

### 2. Spesifikasi Endpoint REST API (`backend/src/routes/`)

#### Auth & Profil (`auth.ts`)
- `POST /api/auth/login` : Dilindungi rate limiter (`loginRateLimiter`), validasi `identifier` + `password` via `bcryptjs`, set cookie `rafihub_session` (`HttpOnly`, `SameSite=Lax`, `Secure` di produksi), kembalikan `{ user }`.
- `POST /api/auth/logout` : Hapus cookie sesi `rafihub_session`.
- `GET /api/auth/me` : Ambil profil aktif + jumlah notifikasi belum dibaca.
- `PATCH /api/auth/profile` : Perbarui email opsional (validasi format email).
- `POST /api/auth/change-password` : Ganti kata sandi sendiri (wajib validasi `currentPassword`, minimal 6 karakter non-spasi), naikkan `token_version` untuk mencabut sesi lama, dan terbitkan cookie baru.

#### Administrasi (`admin.ts`, seluruhnya dilindungi `requireRole('admin')`)
- `GET /api/admin/users?role=&search=` : Daftar user dengan filter peran & pencarian `LIKE`.
- `POST /api/admin/users` : Tambah user baru + cek duplikasi `identifier`.
- `PATCH /api/admin/users/:id` : Ubah data/status aktif user (mencegah Admin menonaktifkan akun sendiri).
- `POST /api/admin/users/:id/reset-password` : Reset kata sandi user oleh Admin.
- `POST /api/admin/users/import-csv` : Impor CSV (mendukung koma `,` atau titik koma `;`, BOM UTF-8, alias header Indonesia/Inggris), mengembalikan `{ imported, failed, errors[] }`.
- `GET/POST/PATCH /api/admin/terms` : Kelola semester; aktivasi semester menonaktifkan semester lain dalam 1 transaksi atomik.
- `POST/PATCH/DELETE /api/admin/classes` : Kelola kelas dan sinkronisasi slot `class_schedules` dalam transaksi.
- `POST /api/admin/classes/:id/enroll` : Tambah (`add`) atau keluarkan (`remove`) daftar siswa.
- `POST /api/admin/classes/:id/copy-students` : Salin siswa dari `sourceClassId` memakai `INSERT OR IGNORE`.

#### Kelas, Jadwal, Pertemuan, Materi & Absensi (`classes.ts`, `sessions.ts`)
- `GET /api/dashboard` : Agregasi terukur sesuai peran (`weeklySchedule`, `classes`, `announcements`, `openAttendanceSessions`, plus `upcomingAssignments` untuk siswa, `ungradedSubmissions` untuk guru, `adminSummary` untuk admin).
- `GET /api/classes` & `GET /api/classes/:id` : Daftar dan detail lengkap kelas (termasuk cek `canAccessClass` / `canManageClass`).
- `POST /api/classes/join` : Siswa gabung via `join_code` aktif.
- `PATCH /api/classes/:id/join-code` : Toggle aktif atau regenerasi kode 6 karakter (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
- `POST/PATCH/DELETE /api/classes/:classId/sessions` & `/api/sessions/:id` : CRUD pertemuan dengan nomor pertemuan otomatis.
- `POST /api/sessions/:sessionId/materials` (`multipart/form-data`) & `DELETE /api/materials/:id` : Materi teks + file + link eksternal.
- `PATCH /api/sessions/:sessionId/attendance-window` : Buka/tutup sesi absensi mandiri (5-720 menit) + kirim notifikasi `attendance_open` ke seluruh siswa kelas.
- `GET /api/sessions/:sessionId/attendance` : Status pribadi (siswa) atau matriks seluruh siswa kelas (guru/admin).
- `POST /api/sessions/:sessionId/attendance/self` (`multipart/form-data`) : Absensi mandiri siswa (`hadir`/`izin`/`sakit`), cek batas waktu otomatis, wajib alasan jika `izin`/`sakit`.
- `PUT /api/sessions/:sessionId/attendance/manual` : Simpan massal status kehadiran manual oleh guru (`ON CONFLICT DO UPDATE`).
- `GET /api/classes/:classId/attendance-recap?format=csv` : Hitung total `hadir`/`izin`/`sakit`/`alpha`/`belum` & persentase hadir per siswa; kembalikan JSON atau file CSV UTF-8 BOM.

#### Tugas, Penilaian, Komunikasi & File (`assignments.ts`, `communications.ts`, `files.ts`)
- `POST /api/classes/:classId/assignments` (`multipart/form-data`), `DELETE /api/assignments/:id`, `GET /api/assignments/:id`.
- `POST /api/assignments/:id/submit` (`multipart/form-data`) : Siswa kirim/perbarui jawaban sebelum dinilai; deteksi `is_late = now > due_at`.
- `PATCH /api/submissions/:id/grade` : Guru beri skor `0..max_score` & `feedback` + notifikasi `grade_posted`.
- `GET /api/classes/:classId/gradebook` & `GET /api/classes/:classId/gradebook/export.csv` : Matriks nilai seluruh siswa x seluruh tugas + rata-rata + ekspor CSV riil.
- `GET/POST/DELETE /api/announcements`, `GET/POST/DELETE /api/comments`, `GET/PATCH/POST /api/notifications`.
- `GET /api/events` : Stream **Server-Sent Events (SSE)** terautentikasi (`?token=<jwt>`) dengan heartbeat `: ping` tiap 25 detik. Mendorong event real-time `connected`, `notification:new`, `attendance:updated`, `assignment:updated`, `material:updated`, `session:updated`, `comment:updated`, dan `announcement:updated` ke klien yang relevan.
- `GET /api/files/:category/:filename` : Validasi kategori whitelist (`materials`, `submissions`, `attendance`, `assignments`), sanitasi `path.basename` (anti path traversal), serta verifikasi kepemilikan/keanggotaan kelas sebelum `res.download()`.

---

### 3. Keamanan & Validasi Berkas (`backend/src/middleware/`)
- **Hashing Kata Sandi:** `bcryptjs` (cost factor 10).
- **JWT Cookie Auth & Revocation (`auth.ts`):** Cookie `rafihub_session` (`HttpOnly; SameSite=Lax`, ditambah `Secure` di produksi) untuk API, SSE (`/api/events`), unduhan file, dan ekspor CSV (tanpa token di `localStorage` atau query URL). Wajib `JWT_SECRET` di produksi (`VERCEL=1` / `NODE_ENV=production`) serta mendukung pencabutan sesi instan melalui kolom `token_version` saat ganti/reset sandi.
- **Rate Limiting & Security Headers (`rateLimit.ts`, `app.ts`):** Pembatasan percobaan gagal pada login (`429`) dan kode kelas, CORS whitelist ketat, serta header `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan `Permissions-Policy`.
- **Upload Multer v2 (`upload.ts`):** Guard otorisasi sebelum penulisan disk, pembersihan file yatim otomatis, batas ukuran 10 MB lokal (4 MB di Vercel), nama file acak, dan filter ketat ekstensi + MIME type (`ALLOWED_EXTENSIONS` & `ALLOWED_MIME_TYPES`), plus proteksi formula CSV (`'=`, `'+`, `'-`, `'@`) di `csv.ts`.

---

### 4. Arsitektur Frontend & Sistem Desain (`frontend/src/`)

- **State & Routing:**
  - `AuthContext.tsx` menyimpan sesi `user`, status `loading`, counter `unreadNotifications`, status koneksi `realtimeStatus`, serta `liveToast` untuk pemberitahuan real-time.
  - `lib/realtime.ts` mengelola koneksi native `EventSource` ke `/api/events`, reconnect otomatis, dan event bus bagi halaman `DashboardPage`, `ClassDetailPage`, `RekapNilaiPage`, `AnnouncementsPage`, `DiscussionBox`, serta modal notifikasi `AppShell` untuk melakukan pembaruan data senyap tanpa reload halaman.
  - `App.tsx` menyediakan `ProtectedRoute` dengan dukungan pembatasan peran (`roles={['admin']}`).
  - `lib/api.ts` memusatkan pemanggilan `fetch('/api...')`, injeksi Bearer token, dan konversi error HTTP menjadi `ApiError`.
- **Komponen Inti (`frontend/src/components/`):**
  - `AppShell.tsx`: Sidebar desktop dapat diciutkan (`aria-expanded`), drawer mobile native `<dialog class="rf-drawer">`, topbar dengan tombol notifikasi dan avatar inisial.
  - `Modal.tsx`: Wrapper native `<dialog class="rf-dialog">` memakai `showModal()`, `overscroll-behavior: contain`, `closedby="any"` + fallback pointer luar.
  - `StateViews.tsx`: `LoadingState` (`role="status"`), `ErrorState` (`role="alert"` + tombol muat ulang), dan `EmptyState` (judul + penyebab + aksi).
  - `DiscussionBox.tsx`: Komponen diskusi reusable untuk `material` dan `assignment`.
  - `Icons.tsx`: Set ikon SVG terkurasi (`strokeWidth={1.75}`, `aria-hidden="true"`) + `BrandMark` RafiHub oleh RafiLabs.
- **Token Visual (`frontend/src/styles/tokens.css`):**
  - Latar halaman `#F7F8FA`, permukaan `#FFFFFF`, teks utama `#111827`, teks sekunder `#475569`.
  - Warna primer `#1B365D` (Deep Slate Navy), aksen tunggal `#0F766E` (Academic Teal).
  - Tipografi `Plus Jakarta Sans` (UI) dan `IBM Plex Mono` (`font-variant-numeric: tabular-nums` untuk kode/angka).
  - Media query `@media (prefers-reduced-motion: reduce)` menonaktifkan transisi bagi pengguna yang memilih pengurangan gerak.

---

### 5. Panduan Menjalankan & Pemeliharaan Lokal

```powershell
# 1. Backend (Port 4000)
cd c:\Website\LMS\backend
npm.cmd install
npm.cmd run build
npm.cmd start

# 2. Frontend (Port 5173)
cd c:\Website\LMS\frontend
npm.cmd install
npm.cmd run dev
```

- **Reset Database Demo:** Hentikan server backend, hapus file `backend/data/rafihub.sqlite` (beserta `-wal`/`-shm` jika ada), lalu jalankan ulang backend; skema dan data demo akan dibuat otomatis saat startup.
- **Produksi:** Ganti `JWT_SECRET` dan `CORS_ORIGIN` melalui file `.env` berdasarkan `backend/.env.example`, lalu sajikan hasil `frontend/dist` melalui web server atau reverse proxy bersama backend Express.
