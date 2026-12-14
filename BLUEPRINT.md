# Cetak Biru MVP: RafiHub (oleh RafiLabs)

Dokumen ini adalah rancangan lengkap arsitektur, basis data, API, antarmuka, dan alur kerja **RafiHub**, aplikasi Learning Management System (LMS) berbasis kelas/angkatan milik **RafiLabs**. Tidak ada kode yang ditulis sebelum cetak biru ini disetujui.

---

## 1. Ringkasan Produk & Ruang Lingkup MVP

- **Brand:** RafiLabs
- **Nama Aplikasi:** RafiHub
- **Model LMS:** Kelas berbasis angkatan/sekolah (cohort) dengan jadwal mingguan, materi per pertemuan, absensi hybrid, tugas & penilaian, pengumuman, diskusi, serta notifikasi in-app.
- **Bahasa Antarmuka:** Bahasa Indonesia.
- **Peran Pengguna (RBAC):**
  1. **Admin:** Mengelola akun pengguna (manual, reset password, impor CSV), Tahun Ajaran/Semester, Kelas Mata Pelajaran (assign guru, assign siswa, salin daftar siswa antar kelas), serta Pengumuman Sekolah.
  2. **Guru:** Mengelola Pertemuan/Sesi, Materi pembelajaran, Absensi (buka/tutup sesi berbatas waktu + edit manual), Tugas & Penilaian (0-100 + feedback + ekspor CSV), Kode Kelas opsional, Pengumuman Kelas, dan diskusi materi/tugas.
  3. **Siswa:** Melihat jadwal rutin mingguan, bergabung ke kelas via Kode Kelas, mengakses materi, melakukan absensi mandiri (Hadir/Izin/Sakit + alasan & lampiran opsional), mengumpulkan tugas (file/teks/link), melihat nilai & feedback, berdiskusi, dan memantau notifikasi in-app.
- **Batas Ruang Lingkup MVP (Tidak Dibangun di Fase Ini):** Kuis pilihan ganda otomatis, pembayaran/monetisasi, upload streaming video MP4 langsung ke server, integrasi WhatsApp/Email gateway, serta Dark Mode.

---

## 2. Arsitektur Teknis & Struktur Folder

Aplikasi dipisah menjadi dua proyek mandiri di dalam satu workspace `c:\Website\LMS`:

```text
c:\Website\LMS\
├── BLUEPRINT.md
├── backend/                     # Express.js + TypeScript + SQLite
│   ├── package.json
│   ├── tsconfig.json
│   ├── data/
│   │   └── rafihub.sqlite       # File database SQLite lokal
│   ├── uploads/                 # Penyimpanan file lokal tervalidasi
│   │   ├── materials/           # Lampiran materi (PDF, DOCX, PPTX, gambar)
│   │   ├── submissions/         # Lampiran pengumpulan tugas siswa
│   │   └── attendance/          # Lampiran bukti izin/sakit siswa
│   └── src/
│       ├── index.ts             # Entry server Express & middleware
│       ├── db/
│       │   ├── connection.ts    # Koneksi SQLite (better-sqlite3) + PRAGMA WAL & FK
│       │   ├── schema.ts        # Inisialisasi skema tabel & indeks
│       │   └── seed.ts          # Data contoh siap pakai (Admin, Guru, Siswa, Kelas)
│       ├── middleware/
│       │   ├── auth.ts          # Verifikasi JWT & guard peran (requireRole)
│       │   └── upload.ts        # Konfigurasi multer, batas ukuran & tipe file
│       ├── routes/
│       │   ├── auth.ts          # Login (NIS/NIP/username), profil, ganti password
│       │   ├── admin.ts         # CRUD user, reset password, impor CSV, tahun ajaran, kelas
│       │   ├── classes.ts       # Detail kelas, gabung via kode, salin siswa, jadwal mingguan
│       │   ├── sessions.ts      # Pertemuan/Sesi, Materi, Absensi (hybrid)
│       │   ├── assignments.ts   # Tugas, Submission siswa, Penilaian, Rekap & Ekspor CSV
│       │   ├── communications.ts# Pengumuman sekolah/kelas, Komentar diskusi, Notifikasi
│       │   └── files.ts         # Unduh file terautentikasi & aman dari path traversal
│       └── utils/
│           ├── csv.ts           # Parser impor CSV akun & generator ekspor CSV nilai/absensi
│           └── notify.ts        # Helper pencatatan notifikasi in-app otomatis
└── frontend/                    # React + Vite + TypeScript + Tailwind CSS
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts           # Proxy /api ke backend Express (port 4000)
    ├── index.html               # <html lang="id">, font Plus Jakarta Sans & IBM Plex Mono
    └── src/
        ├── main.tsx
        ├── App.tsx              # Routing berbasis peran & proteksi sesi
        ├── styles/
        │   └── tokens.css       # Design tokens, base cursor/focus, dialog & table styles
        ├── lib/
        │   ├── api.ts           # Fetch wrapper dengan JWT & penanganan error seragam
        │   └── format.ts        # Format tanggal/jam WIB, status absensi & tugas
        ├── context/
        │   └── AuthContext.tsx  # State autentikasi pengguna aktif & unread notifications
        ├── components/
        │   ├── AppShell.tsx     # Sidebar responsif, mobile drawer (<dialog>), topbar & lonceng
        │   ├── Modal.tsx        # Wrapper native <dialog> (Esc, backdrop, focus return)
        │   ├── Tabs.tsx         # Tablist aksesibel berbasis aria-selected & underline
        │   ├── DataTable.tsx    # Tabel semantik responsif (sticky header + container query)
        │   ├── StateViews.tsx   # Loading, Empty (penyebab + aksi), Error (coba lagi)
        │   ├── DiscussionBox.tsx# Komentar/diskusi untuk Materi & Tugas
        │   └── Icons.tsx        # Ikon SVG terkurasi (tanpa emoji, tanpa ikon AI generik)
        └── pages/
            ├── LoginPage.tsx          # Masuk via NIS/NIP/Username + Password (+ demo akun)
            ├── DashboardPage.tsx      # Jadwal mingguan, daftar kelas, pengumuman, ringkasan
            ├── ClassDetailPage.tsx    # Tab Pertemuan/Materi, Absensi, Tugas, Pengumuman, Anggota
            ├── RekapNilaiPage.tsx     # Rekap nilai kelas (Guru: matriks + ekspor CSV, Siswa: rapor)
            ├── AdminUsersPage.tsx     # Manajemen akun, reset password & impor CSV
            ├── AdminAcademicPage.tsx  # Manajemen Tahun Ajaran, Kelas, Jadwal & salin siswa
            ├── AnnouncementsPage.tsx  # Pengumuman sekolah & kelas
            └── ProfilePage.tsx        # Profil pengguna & ganti password
```

### Pertimbangan Teknis Penting
- **Runtime SQLite:** Menggunakan `better-sqlite3` (atau `node:sqlite` bawaan Node 26 bila perlu menghindari native build Windows; kita akan verifikasi di tahap scaffold sehingga bebas error kompilasi C++ di Windows!).
- **Keamanan Autentikasi:** Password di-hash dengan `bcryptjs`, sesi menggunakan `JWT` dengan validasi peran di setiap endpoint.
- **Keamanan Upload & Unduhan:** Validasi ekstensi & MIME (`pdf`, `doc`, `docx`, `ppt`, `pptx`, `xls`, `xlsx`, `jpg`, `jpeg`, `png`, `webp`), batas ukuran 10 MB per file, nama file diacak di disk, dan akses file dilakukan melalui endpoint terautentikasi agar siswa di luar kelas tidak bisa mengunduh tugas siswa lain.

---

## 3. Skema Basis Data (SQLite)

Seluruh tabel menggunakan foreign key aktif (`PRAGMA foreign_keys = ON`) dan timestamp ISO-8601.

```mermaid
erDiagram
    users ||--o{ class_enrollments : "terdaftar"
    users ||--o{ classes : "mengajar"
    academic_terms ||--o{ classes : "memiliki"
    classes ||--o{ class_schedules : "jadwal rutin"
    classes ||--o{ class_enrollments : "anggota"
    classes ||--o{ sessions : "pertemuan"
    sessions ||--o{ materials : "materi"
    sessions ||--o{ attendance_records : "kehadiran"
    sessions ||--o{ assignments : "tugas"
    assignments ||--o{ submissions : "pengumpulan"
    classes ||--o{ announcements : "pengumuman"
    users ||--o{ comments : "komentar"
    users ||--o{ notifications : "notifikasi"
```

### Daftar Tabel Inti

| Tabel | Kolom Utama | Keterangan |
|---|---|---|
| `users` | `id`, `identifier` (UNIQUE: NIS/NIP/username), `full_name`, `role` (`admin`\|`teacher`\|`student`), `email` (nullable), `password_hash`, `is_active`, `created_at` | Login pakai `identifier` + password. Email opsional. |
| `academic_terms` | `id`, `name` (mis. `2026/2027 Ganjil`), `start_date`, `end_date`, `is_active` | Hanya 1 semester aktif utama (bisa filter semester lain). |
| `classes` | `id`, `term_id`, `name` (mis. `Matematika - X IPA 1`), `subject`, `description`, `teacher_id`, `join_code` (UNIQUE, nullable), `join_code_enabled`, `created_at` | Kelas mata pelajaran di bawah satu semester. |
| `class_schedules` | `id`, `class_id`, `day_of_week` (1=Senin..7=Minggu), `start_time` (`08:00`), `end_time` (`09:30`), `room` | Jadwal rutin mingguan (1 kelas bisa punya lebih dari 1 hari). |
| `class_enrollments` | `id`, `class_id`, `student_id`, `enrolled_at`, UNIQUE(`class_id`, `student_id`) | Daftar siswa terdaftar di kelas. Mendukung salin dari kelas lain. |
| `sessions` | `id`, `class_id`, `meeting_number`, `title`, `session_date`, `summary`, `attendance_open`, `attendance_closes_at`, `created_at` | Pertemuan/sesi dalam kelas, termasuk status buka-tutup absensi mandiri. |
| `materials` | `id`, `session_id`, `class_id`, `title`, `content`, `file_path`, `file_name`, `file_mime`, `external_url`, `created_by`, `created_at` | Materi teks + file dokumen opsional + link/embed eksternal (YouTube/Drive/web). |
| `attendance_records` | `id`, `session_id`, `student_id`, `status` (`hadir`\|`izin`\|`sakit`\|`alpha`), `note`, `attachment_path`, `attachment_name`, `marked_by`, `marked_via` (`self`\|`teacher`), `updated_at` | UNIQUE(`session_id`, `student_id`). Siswa bisa isi mandiri saat sesi dibuka; guru bisa edit kapan saja. |
| `assignments` | `id`, `class_id`, `session_id` (nullable), `title`, `instructions`, `attachment_path`, `attachment_name`, `due_at`, `max_score` (default 100), `created_by`, `created_at` | Tugas terkait sesi pertemuan atau tingkat kelas. |
| `submissions` | `id`, `assignment_id`, `student_id`, `text_answer`, `link_url`, `file_path`, `file_name`, `submitted_at`, `is_late`, `score` (0-100, nullable), `feedback`, `graded_by`, `graded_at` | UNIQUE(`assignment_id`, `student_id`). Siswa boleh memperbarui jawaban sebelum dinilai; tetap bisa kumpul lewat deadline dengan `is_late = 1`. |
| `announcements` | `id`, `scope` (`school`\|`class`), `class_id` (nullable), `title`, `body`, `created_by`, `created_at` | Pengumuman sekolah (Admin) dan pengumuman kelas (Guru). |
| `comments` | `id`, `target_type` (`material`\|`assignment`), `target_id`, `user_id`, `body`, `created_at` | Kolom diskusi/komentar per materi dan per tugas. |
| `notifications` | `id`, `user_id`, `type` (`assignment_new`\|`attendance_open`\|`grade_posted`\|`announcement`\|`comment`), `title`, `message`, `link_url`, `is_read`, `created_at` | Notifikasi in-app untuk ikon lonceng di header. |

---

## 4. Kontrak API Backend (REST `/api`)

### Autentikasi & Profil
- `POST /api/auth/login` : Login dengan `{ identifier, password }`, mengembalikan JWT & data user.
- `GET /api/auth/me` : Ambil profil user aktif + jumlah notifikasi belum dibaca.
- `POST /api/auth/change-password` : Ganti password akun sendiri (memerlukan password lama).

### Administrasi (Role: `admin`)
- `GET /api/admin/users` : Daftar akun (filter peran & pencarian NIS/NIP/nama).
- `POST /api/admin/users` : Buat akun baru (set password awal).
- `PATCH /api/admin/users/:id` : Ubah nama, identifier, email, peran, atau status aktif.
- `POST /api/admin/users/:id/reset-password` : Reset password oleh Admin.
- `POST /api/admin/users/import-csv` : Impor massal akun dari CSV (`identifier,full_name,role,password,email`) dengan laporan baris berhasil & gagal.
- `GET /api/admin/terms`, `POST /api/admin/terms`, `PATCH /api/admin/terms/:id` : Kelola Tahun Ajaran/Semester.
- `POST /api/admin/classes`, `PATCH /api/admin/classes/:id`, `DELETE /api/admin/classes/:id` : Kelola Kelas & jadwal rutin mingguan.
- `POST /api/admin/classes/:id/enroll` : Tambah/hapus siswa di kelas.
- `POST /api/admin/classes/:id/copy-students` : Salin daftar siswa dari kelas sumber (`sourceClassId`).

### Kelas, Jadwal & Pertemuan (Role: `admin`, `teacher`, `student`)
- `GET /api/dashboard` : Ringkasan sesuai peran (jadwal rutin mingguan, kelas aktif, pengumuman terbaru, tugas mendatang/belum dinilai, sesi absensi sedang dibuka).
- `GET /api/classes` : Daftar kelas yang diikuti/diajar (atau semua kelas untuk Admin).
- `POST /api/classes/join` : Siswa bergabung ke kelas memakai Kode Kelas.
- `GET /api/classes/:id` : Detail kelas lengkap (info guru, jadwal, kode kelas, anggota, daftar pertemuan).
- `PATCH /api/classes/:id/join-code` : Guru mengaktifkan/menonaktifkan atau regenerasi Kode Kelas.
- `POST /api/classes/:id/sessions`, `PATCH /api/sessions/:id`, `DELETE /api/sessions/:id` : Kelola Pertemuan/Sesi.

### Materi & Absensi
- `POST /api/sessions/:sessionId/materials` : Guru tambah materi (multipart: teks + file opsional + link/embed).
- `DELETE /api/materials/:id` : Guru hapus materi.
- `PATCH /api/sessions/:sessionId/attendance-window` : Guru buka/tutup absensi mandiri (dengan durasi/batas waktu) dan kirim notifikasi otomatis ke siswa kelas.
- `POST /api/sessions/:sessionId/attendance/self` : Siswa kirim absen mandiri (`hadir`/`izin`/`sakit` + alasan + file bukti opsional).
- `PUT /api/sessions/:sessionId/attendance/manual` : Guru input/edit status kehadiran manual (`hadir`/`izin`/`sakit`/`alpha`) per siswa atau massal.
- `GET /api/classes/:id/attendance-recap` : Rekap kehadiran & persentase per siswa di kelas (plus ekspor CSV opsional).

### Tugas, Pengumpulan & Penilaian
- `POST /api/classes/:id/assignments`, `PATCH /api/assignments/:id`, `DELETE /api/assignments/:id` : Guru kelola tugas (+ notifikasi ke siswa kelas).
- `GET /api/assignments/:id` : Detail tugas, pengumpulan siswa sendiri (jika siswa) atau seluruh daftar pengumpulan siswa (jika guru).
- `POST /api/assignments/:id/submit` : Siswa kumpul/perbarui jawaban (file, teks, dan/atau link). Sistem otomatis memberi flag `is_late` jika melewati `due_at`.
- `PATCH /api/submissions/:id/grade` : Guru beri nilai (`0-100`) & feedback (+ notifikasi ke siswa).
- `GET /api/classes/:id/gradebook` : Rekap nilai seluruh tugas kelas.
- `GET /api/classes/:id/gradebook/export.csv` : Unduh rekap nilai dalam format CSV riil.

### Komunikasi, Notifikasi & File
- `GET /api/announcements`, `POST /api/announcements`, `DELETE /api/announcements/:id` : Pengumuman sekolah (Admin) dan pengumuman kelas (Guru) + notifikasi otomatis.
- `GET /api/comments?targetType=&targetId=`, `POST /api/comments`, `DELETE /api/comments/:id` : Diskusi pada Materi dan Tugas.
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` : Daftar & tandai terbaca notifikasi in-app.
- `GET /api/files/:category/:filename` : Unduh/tampilkan file lampiran dengan cek hak akses.

---

## 5. Arah Desain UI/UX & Keputusan Sistem Desain (Antislop + Modern Web Guidance)

> **Design Read:** Membaca proyek ini sebagai aplikasi web LMS sekolah/angkatan (**RafiHub** oleh **RafiLabs**) untuk Admin, Guru, dan Siswa, dengan bahasa visual editorial akademis yang tenang dan terstruktur, dial **ENERGY 1 / RHYTHM 2 / MOTION 1**.

### Alasan Keputusan Visual Utama
1. **Palet Warna (maksimal 2 warna inti + 1 aksen, kontras WCAG AA >= 4.5:1):**
   - **Dasar Netral:** `#F7F8FA` (latar halaman kertas bersih), `#FFFFFF` (permukaan konten), `#111827` (teks utama), `#4B5563` (teks sekunder), `#E2E8F0` (garis pemisah tipis). Alasan: memberi ruang baca nyaman bagi materi panjang, jadwal, dan tabel nilai tanpa kelelahan mata di Light Mode.
   - **Warna Inti 1 (Identitas Primer):** Deep Slate Navy `#1B365D` untuk sidebar/brand mark, heading struktural, dan elemen navigasi aktif. Alasan: mencerminkan karakter lembaga pendidikan yang formal, rapi, dan dapat dipercaya.
   - **Aksen Tunggal (Key Moment):** Academic Teal `#0F766E` (hover `#0D5E58`) khusus untuk aksi primer (kumpul tugas, simpan, buka absen, tab terpilih) dan indikator status Hadir. Alasan: menjaga fokus mata langsung ke aksi terpenting di setiap halaman tanpa memenuhi layar dengan warna aksen.
   - **Warna Semantik Status:** Amber tua `#B45309` (Terlambat / Izin), Biru `#1D4ED8` (Sakit / Info), Merah `#B91C1C` (Alpha / Error) hanya pada penanda status data riil.
2. **Tipografi:**
   - **Plus Jakarta Sans** untuk antarmuka & judul: dirancang dengan keterbacaan tinggi pada huruf Latin berbahasa Indonesia dan ritme visual yang hangat namun disiplin.
   - **IBM Plex Mono** (ukuran teks badan/kecil saja, bukan judul besar) khusus untuk Kode Kelas, NIS/NIP, jam jadwal, dan angka nilai tabular (`font-variant-numeric: tabular-nums`) agar kolom angka rata lurus saat dipindai Guru.
3. **Tata Letak Berbasis Keputusan (Bukan Template Dashboard Generik):**
   - **Dashboard Siswa:** Fokus utama adalah **Jadwal Mingguan & Aksi Mendesak** (sesi absen yang sedang terbuka + tugas terdekat), diikuti daftar kelas aktif dan pengumuman.
   - **Dashboard Guru:** Fokus utama adalah **Jadwal Mengajar Hari Ini & Antrean Penilaian** (tugas yang sudah dikumpulkan siswa namun belum dinilai), diikuti daftar kelas yang diampu.
   - **Dashboard Admin:** Fokus utama adalah **Status Operasional Semester Aktif** (tautan cepat manajemen akun, semester, kelas, dan pengumuman sekolah) dengan angka riil langsung dari database SQLite.
   - Menghindari "nested boxes" (kotak di dalam kotak) dan menghindari 4 kartu statistik palsu; pemisahan antar blok memakai ruang kosong terstruktur dan garis tipis 1px.
4. **Motif Identitas & Konsistensi Bentuk:**
   - Border radius terukur: `10px` untuk panel/kartu, `8px` untuk tombol & input, `6px` untuk badge status riil (tidak semua berbentuk pil).
   - Shadow minimal: permukaan default datar dengan border `1px`; elevasi hanya pada modal `<dialog>`, popover notifikasi, dan drawer mobile.
   - Motion sesuai **MOTION 1**: transisi hover/focus cepat (`150ms`), menghormati `prefers-reduced-motion: reduce`, tanpa animasi loop/pulse/bounce.
5. **Pola Standar Web Modern:**
   - Modal & form tambah/edit memakai elemen native `<dialog>` dengan `showModal()`, `overscroll-behavior: contain` pada `dialog:modal` & `dialog::backdrop`, `Esc` untuk menutup, serta klik backdrop dengan fallback.
   - Navigasi mobile memakai drawer berbasis `<dialog>` agar fokus dan `Esc` terjaga otomatis.
   - Tabel (Daftar Akun, Rekap Nilai, Rekap Absensi) memakai `<table>` semantik dalam wrapper `role="region" tabindex="0"` dengan header sticky dan transformasi responsif `@container` agar tetap terbaca nyaman di layar HP tanpa overflow horizontal.
   - Form memakai `<label for>`, `aria-describedby`, validasi `:user-invalid` (tidak memerah sebelum interaksi), toggle tampilkan password (`aria-pressed`), dan target sentuh minimal 44px.
   - Tab kelas (Pertemuan & Materi, Absensi, Tugas, Pengumuman, Anggota) memakai `role="tablist"` / `aria-selected="true"` dengan garis bawah pseudo-element yang tidak mengubah dimensi tab.

---

## 6. Konfirmasi Aset Visual & Data Demo

Sebelum menulis kode, mohon konfirmasi apakah pendekatan aset berikut sudah sesuai (atau beri arahan khusus jika ada):
1. **Logo Aplikasi:** Wordmark tipografis **RafiHub** (plus sub-label kecil `oleh RafiLabs`) disertai monogram geometris sederhana huruf **R** dalam kotak `#1B365D` dengan aksen `#0F766E` (tanpa gambar eksternal/generik).
2. **Avatar Pengguna:** Avatar lingkaran berbasis inisial nama pengguna (contoh: `AS`, `BD`) dengan warna latar tenang yang konsisten per peran.
3. **Akun Demo (Seed Data) Siap Coba:**
   - **Admin:** `admin` / `admin123`
   - **Guru:** `NIP198501` (Bu Sari Wijaya) & `NIP198802` (Pak Hendra Pratama) / `guru123`
   - **Siswa:** `NIS202601` (Rafi Ramadhan), `NIS202602` (Nadia Putri), `NIS202603` (Dimas Pratama), `NIS202604` (Aulia Zahra) / `siswa123`
   - Sudah berisi 1 Semester Aktif (`2026/2027 Ganjil`), 2 Kelas dengan jadwal rutin mingguan, beberapa Pertemuan, contoh Materi, sesi Absensi, contoh Tugas, Pengumuman, dan Komentar agar semua alur langsung bisa diuji sejak menit pertama.

---

## 7. Rencana Verifikasi Sebelum Penyerahan

Setelah implementasi selesai, saya akan memverifikasi secara langsung:
1. **Build TypeScript penuh** (`backend` & `frontend`) tanpa error.
2. **Pengujian API End-to-End:** Login 3 peran, impor CSV akun, salin siswa antar kelas, gabung kelas via Kode Kelas, upload materi, absensi mandiri (Hadir & Izin berlampiran) + edit manual guru, pengumpulan tugas (tepat waktu & terlambat), penilaian, ekspor CSV rekap nilai, komentar diskusi, dan notifikasi in-app.
3. **Uji Klik Langsung di Browser (Desktop & Mobile):** Memastikan seluruh tombol/form/tab/modal/drawer bekerja nyata, tidak ada console error, tidak ada overflow horizontal di HP, dan seluruh item Delivery Gate `antislop` berstatus **PASS**.
