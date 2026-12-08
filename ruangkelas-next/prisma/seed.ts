import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_CATEGORIES, getCategoryTonePreset } from "../src/lib/category";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export async function seedCleanDatabase(client: PrismaClient, forceReset = false) {
  if (forceReset) {
    await client.$transaction([
      client.discussionReply.deleteMany(),
      client.discussionPost.deleteMany(),
      client.announcement.deleteMany(),
      client.schedule.deleteMany(),
      client.submission.deleteMany(),
      client.assignment.deleteMany(),
      client.lessonNote.deleteMany(),
      client.lessonProgress.deleteMany(),
      client.enrollment.deleteMany(),
      client.lesson.deleteMany(),
      client.module.deleteMany(),
      client.course.deleteMany(),
      client.category.deleteMany(),
      client.notificationDismissal.deleteMany(),
      client.session.deleteMany(),
      client.user.deleteMany(),
    ]);
  }

  const userCount = await client.user.count();
  if (userCount > 0) return;

  await client.user.create({
    data: {
      email: "admin@ruangkelas.id",
      passwordHash: hashPassword("admin123"),
      role: "admin",
      name: "Admin",
      fullName: "Administrator Ruangkelas",
      title: "Admin · Pengelola Sistem",
    },
  });

  const guru = await client.user.create({
    data: {
      email: "guru@ruangkelas.id",
      passwordHash: hashPassword("guru123"),
      role: "guru",
      name: "Bu Mira",
      fullName: "Mira Lestari, S.Pd.",
      title: "Guru · Pengajar Aktif",
    },
  });

  const siswa = await client.user.create({
    data: {
      email: "siswa@ruangkelas.id",
      passwordHash: hashPassword("siswa123"),
      role: "siswa",
      name: "Naya",
      fullName: "Naya Kirana",
      title: "Siswa · Angkatan 2026",
    },
  });

  for (const def of DEFAULT_CATEGORIES) {
    const preset = getCategoryTonePreset(def.tone);
    await client.category.upsert({
      where: { id: def.id },
      create: {
        id: def.id,
        name: def.name,
        description: def.description,
        tone: def.tone,
        coverBg: preset.coverBg,
        catColor: preset.catColor,
        motifDesktop: preset.motifDesktop,
        motifMobile: preset.motifMobile,
        icon: preset.icon,
        createdBy: null,
      },
      update: {},
    });
  }

  const courseId = "desain-antarmuka";
  await client.course.create({
    data: {
      id: courseId,
      title: "Dasar Desain Antarmuka",
      category: "DESAIN",
      coverBg: "#e5efe7",
      catColor: "#214a38",
      motifDesktop: "/assets/motif-desain.svg",
      motifMobile: "/assets/motif-desain-mobile.svg",
      icon: "/assets/ikon-class-design.svg",
      duration: "4 Jam 30 Menit",
      description:
        "Pelajari prinsip dasar perancangan antarmuka digital melalui struktur kelas bertahap: teks Markdown, video penjelasan, panduan PDF, dan praktik interaktif.",
      teacherId: guru.id,
    },
  });

  const unlockThreeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

  // Level 2: Module / Section
  await client.module.create({
    data: {
      id: "mod-fondasi",
      courseId,
      sortOrder: 1,
      title: "Fondasi UI & UX",
      description: "Konsep dasar antarmuka digital, keterbacaan, dan hierarki visual.",
      dripMode: "none",
      unlockAt: null,
      requirePrevious: false,
    },
  });

  await client.module.create({
    data: {
      id: "mod-grid-komponen",
      courseId,
      sortOrder: 2,
      title: "Grid, Layout & Komponen",
      description: "Panduan grid 12 kolom dan eksplorasi komponen UI interaktif secara bertahap.",
      dripMode: "none",
      unlockAt: null,
      requirePrevious: false,
    },
  });

  await client.module.create({
    data: {
      id: "mod-evaluasi",
      courseId,
      sortOrder: 3,
      title: "Studi Kasus & Evaluasi Akhir",
      description: "Materi lanjutan yang terbuka bertahap sesuai jadwal rilis kelas.",
      dripMode: "schedule",
      unlockAt: unlockThreeDaysLater,
      requirePrevious: false,
    },
  });

  // Level 3: Lessons (Markdown, Video, PDF, Embed + Drip Content)
  const lessonsData = [
    {
      id: "ls-1-1",
      moduleId: "mod-fondasi",
      sortOrder: 1,
      title: "Pengenalan UI & UX",
      duration: "25 Menit",
      summary: "Memahami peran antarmuka visual (UI) dan pengalaman pengguna (UX) pada aplikasi belajar.",
      contentType: "markdown",
      mediaUrl: null,
      contentBody: [
        "## Apa Perbedaan UI dan UX?",
        "",
        "**User Interface (UI)** berfokus pada tampilan visual yang dilihat dan disentuh pengguna—mulai dari tipografi, palet warna, tombol aksi, hingga tata letak kartu.",
        "",
        "**User Experience (UX)** mencakup alur menyeluruh yang memastikan pengguna memahami fungsi tiap elemen dengan cepat dan bebas kebingungan.",
        "",
        "### Prinsip Utama",
        "- Jaga **kontras teks** agar nyaman dibaca pada desktop maupun ponsel.",
        "- Tonjolkan **1 aksi prioritas** di setiap bagian layar.",
        "- Susun navigasi dengan struktur hierarki yang konsisten.",
        "",
        "> Catatan penting: Sebelum memilih warna atau ikon, tuliskan dulu tugas utama yang harus diselesaikan pengguna pada layar tersebut.",
      ].join("\n"),
      points: [
        "UI berfokus pada kejelasan visual dan konsistensi komponen.",
        "UX memastikan alur belajar terasa ringkas dan mudah dipahami.",
        "Keduanya saling melengkapi pada setiap tahap perancangan.",
      ],
      tip: "Tip desain: Gunakan maksimal 2–3 tingkatan penekanan agar mata siswa langsung tertuju pada informasi inti.",
      dripMode: "none",
      unlockAt: null,
      requirePrevious: false,
    },
    {
      id: "ls-1-2",
      moduleId: "mod-fondasi",
      sortOrder: 2,
      title: "Video: Prinsip Hierarki Visual",
      duration: "35 Menit",
      summary: "Menonton pemaparan visual tentang pengaturan ukuran huruf, kontras, dan jarak antar elemen.",
      contentType: "video",
      mediaUrl: "https://www.youtube.com/watch?v=qZWDQI3S2bY",
      contentBody: [
        "### Catatan Pendamping Video",
        "Perhatikan bagaimana pengajar mengatur tiga elemen utama pada layar:",
        "1. **Skala Tipografi** antara judul utama, subjudul, dan teks isi.",
        "2. **Kontras Latar & Teks** supaya catatan panjang tidak melelahkan mata.",
        "3. **Spasi (Whitespace)** sebagai pemisah alami tanpa terlalu banyak garis batas.",
        "",
        "Setelah menonton, tandai pelajaran ini selesai untuk membuka **Panduan Sistem Grid 12 Kolom (PDF)** di Modul 2.",
      ].join("\n"),
      points: [
        "Gunakan ukuran huruf yang kontras antara judul (24–32px) dan isi (14px).",
        "Kelompokkan elemen terkait dengan celah yang seragam.",
        "Selesaikan pelajaran ini sebagai prasyarat ke Modul 2.",
      ],
      tip: "Tip video: Catat poin penting langsung pada kolom Catatan Pribadi di bawah sambil menonton.",
      dripMode: "none",
      unlockAt: null,
      requirePrevious: false,
    },
    {
      id: "ls-2-1",
      moduleId: "mod-grid-komponen",
      sortOrder: 1,
      title: "Panduan Sistem Grid 12 Kolom (PDF)",
      duration: "40 Menit",
      summary: "Dokumen panduan grid responsif 12 kolom untuk desktop, 8 kolom tablet, dan 4 kolom ponsel.",
      contentType: "pdf",
      mediaUrl: "/assets/panduan-grid-12-kolom.pdf",
      contentBody: [
        "Baca dokumen PDF di atas atau unduh sebagai referensi saat menyusun tata letak halaman dasbor dan ruang kelas.",
      ].join("\n"),
      points: [
        "Desktop menggunakan 12 kolom dengan celah 24px.",
        "Tablet (834px) menyusut ke 8 kolom atau 2 kolom kartu.",
        "Ponsel (390px) menumpuk konten secara vertikal dengan padding nyaman.",
      ],
      tip: "Tip grid: Gunakan kelipatan spasi 4px atau 8px agar seluruh komponen sejajar rapi.",
      dripMode: "prerequisite",
      unlockAt: null,
      requirePrevious: true,
    },
    {
      id: "ls-2-2",
      moduleId: "mod-grid-komponen",
      sortOrder: 2,
      title: "Eksplorasi Komponen Interaktif (Embed)",
      duration: "45 Menit",
      summary: "Simulasi langsung tombol, kartu, dan state hover/fokus melalui pratinjau eksternal tersemat.",
      contentType: "embed",
      mediaUrl: "https://codepen.io/team/codepen/embed/PNaGbb?default-tab=result",
      contentBody: [
        "### Panduan Eksplorasi",
        "- Amati perubahan gaya saat tombol berada dalam kondisi *hover*, *focus*, dan *disabled*.",
        "- Jika frame terblokir jaringan sekolah, klik tombol **Buka di Tab Baru** di kanan atas pemutar embed.",
      ].join("\n"),
      points: [
        "Komponen konsisten mempercepat pemahaman siswa.",
        "Setiap tombol wajib memiliki status hover, fokus, dan nonaktif yang jelas.",
      ],
      tip: "Tip komponen: Audit seluruh tombol aksi agar memakai radius dan padding yang seragam.",
      dripMode: "prerequisite",
      unlockAt: null,
      requirePrevious: true,
    },
    {
      id: "ls-3-1",
      moduleId: "mod-evaluasi",
      sortOrder: 1,
      title: "Review Studi Kasus & Checklist Produksi",
      duration: "50 Menit",
      summary: "Evaluasi akhir gabungan jadwal rilis dan penyelesaian seluruh materi sebelumnya.",
      contentType: "markdown",
      mediaUrl: null,
      contentBody: [
        "## Checklist Evaluasi Akhir",
        "- Pastikan seluruh materi di Modul 1 dan Modul 2 telah ditandai selesai.",
        "- Periksa responsivitas halaman pada ukuran desktop, tablet, dan ponsel.",
        "- Kumpulkan tugas **Wireframe Halaman Beranda** pada tab Tugas Kelas.",
      ].join("\n"),
      points: [
        "Terbuka bertahap sesuai jadwal rilis modul dan penyelesaian materi sebelumnya.",
        "Merangkum seluruh praktik UI/UX dari awal hingga akhir kelas.",
      ],
      tip: "Tip evaluasi: Gunakan checklist ini sebelum mengirimkan proyek akhir ke guru.",
      dripMode: "both",
      unlockAt: unlockThreeDaysLater,
      requirePrevious: true,
    },
  ];

  for (const l of lessonsData) {
    await client.lesson.create({
      data: {
        id: l.id,
        moduleId: l.moduleId,
        courseId,
        sortOrder: l.sortOrder,
        title: l.title,
        duration: l.duration,
        summary: l.summary,
        contentType: l.contentType,
        contentBody: l.contentBody,
        mediaUrl: l.mediaUrl,
        pointsJson: JSON.stringify(l.points),
        tip: l.tip,
        dripMode: l.dripMode,
        unlockAt: l.unlockAt,
        requirePrevious: l.requirePrevious,
      },
    });
  }

  await client.enrollment.create({
    data: {
      courseId,
      studentId: siswa.id,
      lastLessonId: "ls-1-1",
    },
  });

  await client.assignment.create({
    data: {
      id: "asmt-kuis-pg-01",
      courseId,
      title: "Kuis Pilihan Ganda: Dasar UI & UX",
      type: "Kuis Pilihan Ganda",
      assessmentKind: "quiz_mc",
      passingGrade: 75,
      questionsJson: JSON.stringify([
        {
          id: "q-pg-1",
          prompt: "Apa fokus utama dari User Interface (UI) dalam perancangan aplikasi?",
          options: [
            "Kecepatan server database",
            "Tampilan visual, tipografi, warna, dan tata letak elemen",
            "Struktur tabel relasional SQL",
            "Pengaturan hak akses jaringan",
          ],
          correctIndex: 1,
          points: 25,
        },
        {
          id: "q-pg-2",
          prompt: "Berapa jumlah kolom standar grid responsif pada tampilan desktop yang dibahas di modul?",
          options: ["4 kolom", "6 kolom", "12 kolom", "24 kolom"],
          correctIndex: 2,
          points: 25,
        },
        {
          id: "q-pg-3",
          prompt: "Mengapa kontras antara warna teks dan latar belakang sangat penting?",
          options: [
            "Memperbesar ukuran file gambar",
            "Menjaga keterbacaan agar pengguna cepat memahami informasi tanpa lelah",
            "Menghilangkan kebutuhan navigasi",
            "Agar seluruh elemen memiliki warna yang sama",
          ],
          correctIndex: 1,
          points: 25,
        },
        {
          id: "q-pg-4",
          prompt: "Status apa saja yang sebaiknya tersedia pada komponen tombol yang konsisten?",
          options: [
            "Hanya tampilan normal",
            "Hover, focus, dan disabled",
            "Hanya ukuran font besar",
            "Warna acak di setiap halaman",
          ],
          correctIndex: 1,
          points: 25,
        },
      ]),
      description:
        "Jawab 4 soal pilihan ganda mengenai prinsip dasar UI/UX dan tata letak. Nilai otomatis keluar setelah kuis dikirim (Passing Grade / KKM: 75).",
      dueLabel: "Rabu · 23.59 WIB",
      createdBy: guru.id,
      createdAt: "4 Des 2026 · 09.00 WIB",
    },
  });

  await client.assignment.create({
    data: {
      id: "asmt-esai-01",
      courseId,
      title: "Kuis Esai: Analisis Hierarki Visual",
      type: "Kuis Esai",
      assessmentKind: "essay",
      passingGrade: 70,
      questionsJson: JSON.stringify([
        {
          id: "q-es-1",
          prompt: "Jelaskan perbedaan peran UI dan UX menggunakan contoh nyata pada halaman masuk (login) atau dasbor belajar.",
          points: 50,
        },
        {
          id: "q-es-2",
          prompt: "Bagaimana cara menentukan 1 aksi prioritas pada halaman dasbor agar siswa tidak bingung saat membuka kelas?",
          points: 50,
        },
      ]),
      description:
        "Jawab dua pertanyaan esai berikut secara ringkas dan jelas berdasarkan materi Modul 1. Guru akan menilai berdasarkan rubrik kelengkapan (KKM: 70).",
      dueLabel: "Kamis · 23.59 WIB",
      createdBy: guru.id,
      createdAt: "5 Des 2026 · 10.00 WIB",
    },
  });

  await client.assignment.create({
    data: {
      id: "asmt-upload-01",
      courseId,
      title: "Tugas Upload: Wireframe Halaman Beranda",
      type: "Tugas Upload File",
      assessmentKind: "file_upload",
      passingGrade: 75,
      allowedFileTypes: ".pdf,.png,.jpg,.jpeg,.zip,.docx",
      description:
        "Unggah sketsa wireframe halaman beranda aplikasi pembelajaran untuk desktop dan ponsel (format PDF, gambar PNG/JPG, DOCX, atau ZIP) beserta catatan singkat.",
      dueLabel: "Senin · 23.59 WIB",
      createdBy: guru.id,
      createdAt: "7 Des 2026 · 09.00 WIB",
    },
  });

  await client.schedule.create({
    data: {
      id: "sch-klinik-01",
      courseId,
      day: "07",
      month: "DES",
      title: "Klinik Desain Antarmuka",
      timeLabel: "Senin · 14.00 WIB",
      type: "Klinik",
      tone: "teal",
    },
  });
}

if (require.main === module) {
  seedCleanDatabase(prisma)
    .then(() => {
      console.log("Seed selesai: 1 Admin, 1 Guru, 1 Siswa, 1 Kelas, 3 Modul, 5 Pelajaran, 3 Asesmen (PG/Esai/Upload File).");
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
