import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export async function seedCleanDatabase(client: PrismaClient, forceReset = false) {
  if (forceReset) {
    await client.$transaction([
      client.announcement.deleteMany(),
      client.schedule.deleteMany(),
      client.submission.deleteMany(),
      client.assignment.deleteMany(),
      client.lessonNote.deleteMany(),
      client.moduleProgress.deleteMany(),
      client.enrollment.deleteMany(),
      client.module.deleteMany(),
      client.course.deleteMany(),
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

  const courseId = "desain-antarmuka";
  await client.course.create({
    data: {
      id: courseId,
      title: "Dasar Desain Antarmuka",
      category: "DESAIN",
      coverBg: "#ddf1e9",
      catColor: "#11614f",
      motifDesktop: "/assets/motif-desain.svg",
      motifMobile: "/assets/motif-desain-mobile.svg",
      icon: "/assets/ikon-class-design.svg",
      duration: "4 Jam 30 Menit",
      description:
        "Pelajari prinsip dasar perancangan antarmuka digital yang bersih, terstruktur, dan nyaman digunakan pada desktop maupun perangkat seluler.",
      teacherId: guru.id,
    },
  });

  await client.enrollment.create({
    data: {
      courseId,
      studentId: siswa.id,
      lastModuleId: "da-1",
    },
  });

  const modulesData = [
    {
      id: "da-1",
      sortOrder: 1,
      title: "Pengenalan UI & UX",
      duration: "35 Menit",
      summary:
        "Memahami perbedaan peran antarmuka visual (UI) dan pengalaman pengguna (UX) dalam membangun produk digital.",
      paragraphs: [
        "Desain antarmuka (UI) berfokus pada tampilan visual, tombol, warna, tipografi, dan tata letak yang dilihat pengguna di layar. Sementara itu, pengalaman pengguna (UX) mencakup keseluruhan alur dan kenyamanan saat pengguna mencapai tujuannya.",
        "Antarmuka yang baik tidak hanya terlihat rapi, tetapi juga membantu pengguna memahami fungsi setiap elemen tanpa kebingungan.",
      ],
      points: [
        "UI berfokus pada kejelasan visual dan konsistensi komponen.",
        "UX memastikan alur tugas terasa ringkas dan bebas hambatan.",
        "Keduanya saling melengkapi pada setiap tahap perancangan.",
      ],
      tip: "Tip desain: Sebelum memilih warna atau ikon, tuliskan dulu aksi utama yang harus dilakukan pengguna pada layar tersebut.",
    },
    {
      id: "da-2",
      sortOrder: 2,
      title: "Grid dan tata letak",
      duration: "45 Menit",
      summary:
        "Menyusun sistem grid 12 kolom serta jarak antar kartu agar tampilan tetap rapi di desktop, tablet, dan ponsel.",
      paragraphs: [
        "Sistem grid bertindak sebagai kerangka tak terlihat yang menjaga keselarasan antar elemen. Pada layar desktop, grid membantu membagi ruang antara navigasi samping, area utama, dan panel agenda.",
        "Saat layar mengecil ke tablet atau ponsel, kolom yang sejajar dapat menyusun diri secara vertikal agar keterbacaan tetap terjaga.",
      ],
      points: [
        "Gunakan kelipatan spasi yang konsisten (misal 8px, 12px, 16px, 24px).",
        "Pertahankan batas padding luar yang nyaman di tiap ukuran layar.",
        "Uji tata letak pada lebar 1440px, 834px, dan 390px.",
      ],
      tip: "Tip tata letak: Kelompokkan kartu dengan celah (gap) yang seragam agar ritme halaman terasa tenang.",
    },
    {
      id: "da-3",
      sortOrder: 3,
      title: "Hierarki visual & warna",
      duration: "40 Menit",
      summary:
        "Mengatur kontras warna, bobot tipografi, dan penekanan tombol aksi agar mata pengguna langsung menemukan hal terpenting.",
      paragraphs: [
        "Hierarki visual memandu perhatian pengguna dari informasi paling penting ke detail pendukung. Penggunaan ukuran huruf, ketebalan teks, serta kontras latar dan teks membuat layar cepat dipindai.",
        "Batasi palet warna utama agar halaman tetap fokus: satu warna utama untuk aksi prioritas, satu warna aksen, dan beberapa nada netral.",
      ],
      points: [
        "Pastikan kontras teks terhadap latar memenuhi standar keterbacaan.",
        "Gunakan warna paling menonjol hanya untuk 1 aksi utama di tiap bagian.",
        "Bedakan judul, subjudul, dan teks penjelasan dengan ukuran yang jelas.",
      ],
      tip: "Tip warna: Jika semua elemen berwarna mencolok, tidak ada satu pun elemen yang benar-benar menonjol.",
    },
    {
      id: "da-4",
      sortOrder: 4,
      title: "Komponen & konsistensi",
      duration: "50 Menit",
      summary:
        "Membangun komponen tombol, kartu, lencana, dan formulir yang dapat digunakan ulang di seluruh halaman aplikasi.",
      paragraphs: [
        "Konsistensi mempercepat pemahaman pengguna karena pola yang sama berperilaku sama di setiap halaman. Radius sudut, warna batas kartu, dan gaya tombol sebaiknya distandardisasi.",
        "Dengan komponen terstruktur, tim pengembang dan pengajar dapat menambah fitur baru tanpa merusak keserasian tampilan.",
      ],
      points: [
        "Definisikan gaya baku untuk tombol utama, sekunder, dan berbahaya.",
        "Gunakan pola kartu yang sama untuk menampilkan kelas, tugas, dan jadwal.",
        "Dokumentasikan status hover, fokus, dan nonaktif pada setiap tombol.",
      ],
      tip: "Tip komponen: Audit seluruh halaman untuk memastikan tidak ada ukuran font atau warna batas yang menyimpang.",
    },
  ];

  for (const m of modulesData) {
    await client.module.create({
      data: {
        id: m.id,
        courseId,
        sortOrder: m.sortOrder,
        title: m.title,
        duration: m.duration,
        summary: m.summary,
        paragraphsJson: JSON.stringify(m.paragraphs),
        pointsJson: JSON.stringify(m.points),
        tip: m.tip,
      },
    });
  }

  await client.assignment.create({
    data: {
      id: "tgs-wireframe-01",
      courseId,
      title: "Wireframe Halaman Beranda",
      type: "Tugas",
      description:
        "Buat sketsa wireframe halaman beranda aplikasi pembelajaran untuk tampilan desktop dan ponsel, lalu jelaskan alasan penempatan tombol aksi utamanya.",
      dueLabel: "Senin · 23.59 WIB",
      createdBy: guru.id,
      createdAt: "4 Des 2026 · 09.00 WIB",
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
      console.log("Seed selesai: 1 Admin, 1 Guru, 1 Siswa, 1 Kelas + 4 Modul.");
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
