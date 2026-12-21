import bcrypt from 'bcryptjs';
import { execute, queryOne } from './connection.js';
import { initializeSchema } from './schema.js';

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  await initializeSchema();

  const existing = await queryOne<{ count: number }>('SELECT COUNT(*) AS count FROM users');
  if (existing && Number(existing.count) > 0) {
    return false;
  }

  const adminHash = bcrypt.hashSync('admin123', 10);
  const teacherHash = bcrypt.hashSync('guru123', 10);
  const studentHash = bcrypt.hashSync('siswa123', 10);
  const nowIso = new Date().toISOString();

  // 1. Users
  const adminId = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('admin', 'Administrator RafiLabs', 'admin', 'admin@rafilabs.id', ?)`,
      adminHash,
    )
  ).lastInsertRowid;

  const teacher1Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIP198501', 'Sari Wijaya, S.Pd.', 'teacher', 'sari.wijaya@rafilabs.id', ?)`,
      teacherHash,
    )
  ).lastInsertRowid;

  const teacher2Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIP198802', 'Hendra Pratama, M.Kom.', 'teacher', 'hendra.pratama@rafilabs.id', ?)`,
      teacherHash,
    )
  ).lastInsertRowid;

  const student1Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIS202601', 'Rafi Ramadhan', 'student', NULL, ?)`,
      studentHash,
    )
  ).lastInsertRowid;

  const student2Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIS202602', 'Nadia Putri', 'student', 'nadia.putri@siswa.id', ?)`,
      studentHash,
    )
  ).lastInsertRowid;

  const student3Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIS202603', 'Dimas Pratama', 'student', NULL, ?)`,
      studentHash,
    )
  ).lastInsertRowid;

  const student4Id = (
    await execute(
      `INSERT INTO users (identifier, full_name, role, email, password_hash)
       VALUES ('NIS202604', 'Aulia Zahra', 'student', NULL, ?)`,
      studentHash,
    )
  ).lastInsertRowid;

  // 2. Academic Term
  const termId = (
    await execute(
      `INSERT INTO academic_terms (name, start_date, end_date, is_active)
       VALUES ('2026/2027 Ganjil', '2026-07-13', '2026-12-18', 1)`,
    )
  ).lastInsertRowid;

  // 3. Classes
  const mathClassId = (
    await execute(
      `INSERT INTO classes (term_id, name, subject, description, teacher_id, join_code, join_code_enabled)
       VALUES (?, 'Matematika - X IPA 1', 'Matematika Wajib', 'Pembahasan eksponen, logaritma, fungsi kuadrat, dan sistem persamaan linear untuk kelas X IPA 1.', ?, 'MTK10A', 1)`,
      termId,
      teacher1Id,
    )
  ).lastInsertRowid;

  const infoClassId = (
    await execute(
      `INSERT INTO classes (term_id, name, subject, description, teacher_id, join_code, join_code_enabled)
       VALUES (?, 'Informatika - X IPA 1', 'Informatika', 'Dasar algoritma, pemrograman web, dan pengolahan data terstruktur.', ?, 'INF10A', 1)`,
      termId,
      teacher2Id,
    )
  ).lastInsertRowid;

  // 4. Schedules
  await execute(
    `INSERT INTO class_schedules (class_id, day_of_week, start_time, end_time, room)
     VALUES (?, 1, '07:30', '09:00', 'Ruang 101'), (?, 3, '10:00', '11:30', 'Ruang 101')`,
    mathClassId,
    mathClassId,
  );
  await execute(
    `INSERT INTO class_schedules (class_id, day_of_week, start_time, end_time, room)
     VALUES (?, 2, '09:30', '11:00', 'Lab Komputer 1'), (?, 4, '13:00', '14:30', 'Lab Komputer 1')`,
    infoClassId,
    infoClassId,
  );

  // 5. Enrollments (Rafi, Nadia, Dimas in both; Aulia only in Math so join-code demo can join Info)
  for (const sid of [student1Id, student2Id, student3Id, student4Id]) {
    await execute(
      'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)',
      mathClassId,
      sid,
    );
  }
  for (const sid of [student1Id, student2Id, student3Id]) {
    await execute(
      'INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)',
      infoClassId,
      sid,
    );
  }

  // 6. Sessions
  const mSess1 = (
    await execute(
      `INSERT INTO sessions (class_id, meeting_number, title, session_date, summary, attendance_open)
       VALUES (?, 1, 'Sifat-Sifat Bilangan Berpangkat (Eksponen)', '2026-12-07', 'Memahami definisi pangkat bulat positif, nol, negatif, dan sifat operasi eksponen.', 0)`,
      mathClassId,
    )
  ).lastInsertRowid;

  const closesSoon = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  const mSess2 = (
    await execute(
      `INSERT INTO sessions (class_id, meeting_number, title, session_date, summary, attendance_open, attendance_closes_at)
       VALUES (?, 2, 'Persamaan Eksponen dan Penerapan Pertumbuhan', '2026-12-14', 'Menyelesaikan persamaan eksponen sederhana serta studi kasus pertumbuhan populasi.', 1, ?)`,
      mathClassId,
      closesSoon,
    )
  ).lastInsertRowid;

  const iSess1 = (
    await execute(
      `INSERT INTO sessions (class_id, meeting_number, title, session_date, summary, attendance_open)
       VALUES (?, 1, 'Pengantar Algoritma & Flowchart', '2026-12-08', 'Menyusun langkah logis pemecahan masalah menggunakan diagram alir standar.', 0)`,
      infoClassId,
    )
  ).lastInsertRowid;

  // 7. Materials
  const mat1 = (
    await execute(
      `INSERT INTO materials (session_id, class_id, title, content, external_url, created_by)
       VALUES (?, ?, 'Ringkasan Hukum Eksponen', 'Catatan utama pertemuan pertama:\n1. a^m * a^n = a^(m+n)\n2. a^m / a^n = a^(m-n)\n3. (a^m)^n = a^(m*n)\n4. a^0 = 1 untuk setiap a tidak sama dengan 0.\n\nPelajari contoh soal pada tautan video sebelum mengerjakan latihan.', 'https://www.youtube.com/watch?v=kITJ6qH7jS0', ?)`,
      mSess1,
      mathClassId,
      teacher1Id,
    )
  ).lastInsertRowid;

  await execute(
    `INSERT INTO materials (session_id, class_id, title, content, external_url, created_by)
     VALUES (?, ?, 'Modul Latihan Persamaan Eksponen', 'Bahas 5 bentuk persamaan eksponen dari bentuk dasar a^f(x) = a^p hingga bentuk kuadrat.', 'https://drive.google.com', ?)`,
    mSess2,
    mathClassId,
    teacher1Id,
  );

  await execute(
    `INSERT INTO materials (session_id, class_id, title, content, external_url, created_by)
     VALUES (?, ?, 'Simbol Dasar Flowchart', 'Flowchart menggunakan terminator (oval), proses (persegi panjang), keputusan (belah ketupat), dan input/output (jajar genjang).', NULL, ?)`,
    iSess1,
    infoClassId,
    teacher2Id,
  );

  // 8. Attendance records for Session 1
  await execute(
    `INSERT INTO attendance_records (session_id, student_id, status, note, marked_by, marked_via)
     VALUES (?, ?, 'hadir', '', ?, 'teacher'),
            (?, ?, 'hadir', '', ?, 'teacher'),
            (?, ?, 'izin', 'Mengikuti lomba basket antar sekolah', ?, 'self'),
            (?, ?, 'hadir', '', ?, 'teacher')`,
    mSess1,
    student1Id,
    teacher1Id,
    mSess1,
    student2Id,
    teacher1Id,
    mSess1,
    student3Id,
    student3Id,
    mSess1,
    student4Id,
    teacher1Id,
  );

  await execute(
    `INSERT INTO attendance_records (session_id, student_id, status, note, marked_by, marked_via)
     VALUES (?, ?, 'hadir', '', ?, 'teacher'),
            (?, ?, 'hadir', '', ?, 'teacher'),
            (?, ?, 'sakit', 'Demam, surat keterangan dokter menyusul', ?, 'self')`,
    iSess1,
    student1Id,
    teacher2Id,
    iSess1,
    student2Id,
    teacher2Id,
    iSess1,
    student3Id,
    student3Id,
  );

  // 9. Assignments
  const pastDue = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const nextDue = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

  const assign1 = (
    await execute(
      `INSERT INTO assignments (class_id, session_id, title, instructions, due_at, max_score, created_by)
       VALUES (?, ?, 'Latihan Soal Hukum Eksponen', 'Kerjakan 5 soal penyederhanaan eksponen di buku catatan, foto hasil kerja atau ketik langkah penyelesaian di kolom jawaban.', ?, 100, ?)`,
      mathClassId,
      mSess1,
      pastDue,
      teacher1Id,
    )
  ).lastInsertRowid;

  const assign2 = (
    await execute(
      `INSERT INTO assignments (class_id, session_id, title, instructions, due_at, max_score, created_by)
       VALUES (?, ?, 'Studi Kasus Pertumbuhan Eksponensial', 'Buat analisis singkat mengenai pertumbuhan bakteri dengan laju 2x per jam selama 6 jam. Sertakan persamaan modelnya.', ?, 100, ?)`,
      mathClassId,
      mSess2,
      nextDue,
      teacher1Id,
    )
  ).lastInsertRowid;

  await execute(
    `INSERT INTO assignments (class_id, session_id, title, instructions, due_at, max_score, created_by)
     VALUES (?, ?, 'Membuat Flowchart Sistem Perpustakaan', 'Buat diagram alir peminjaman buku di perpustakaan sekolah dan unggah dalam format PDF atau gambar PNG.', ?, 100, ?)`,
    infoClassId,
    iSess1,
    nextDue,
    teacher2Id,
  );

  // 10. Submissions (1 graded, 1 waiting for teacher grade)
  await execute(
    `INSERT INTO submissions (assignment_id, student_id, text_answer, link_url, submitted_at, is_late, score, feedback, graded_by, graded_at)
     VALUES (?, ?, '1) 2^3 * 2^4 = 2^7 = 128\n2) 5^6 / 5^2 = 5^4 = 625\n3) (3^2)^3 = 3^6 = 729', '', ?, 0, 92, 'Langkah penyelesaian sangat rapi dan sistematis. Pertahankan.', ?, ?)`,
    assign1,
    student1Id,
    new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    teacher1Id,
    nowIso,
  );

  await execute(
    `INSERT INTO submissions (assignment_id, student_id, text_answer, link_url, submitted_at, is_late)
     VALUES (?, ?, '1) 2^7 = 128\n2) 5^4 = 625\n3) 3^6 = 729', '', ?, 1)`,
    assign1,
    student2Id,
    new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  );

  // 11. Announcements
  await execute(
    `INSERT INTO announcements (scope, class_id, title, body, created_by)
     VALUES ('school', NULL, 'Jadwal Penilaian Akhir Semester 2026/2027 Ganjil', 'Pelaksanaan Penilaian Akhir Semester dimulai tanggal 21 Desember 2026. Pastikan seluruh tugas dan absensi kelas telah diselesaikan.', ?)`,
    adminId,
  );

  await execute(
    `INSERT INTO announcements (scope, class_id, title, body, created_by)
     VALUES ('class', ?, 'Persiapan Pertemuan 2 Matematika', 'Jangan lupa melakukan absensi mandiri pada awal jam pelajaran dan siapkan buku berpetak untuk grafik fungsi eksponen.', ?)`,
    mathClassId,
    teacher1Id,
  );

  // 12. Comments
  await execute(
    `INSERT INTO comments (target_type, target_id, user_id, body)
     VALUES ('material', ?, ?, 'Bu, apakah sifat a^0 = 1 berlaku juga jika a bernilai negatif seperti (-3)^0?'),
            ('material', ?, ?, 'Betul Rafi, untuk semua bilangan real selain nol, termasuk bilangan negatif, (-3)^0 tetap bernilai 1.')`,
    mat1,
    student1Id,
    mat1,
    teacher1Id,
  );

  // 13. Notifications
  await execute(
    `INSERT INTO notifications (user_id, type, title, message, link_url)
     VALUES (?, 'attendance_open', 'Absensi dibuka: Matematika - X IPA 1', 'Pertemuan 2 (Persamaan Eksponen dan Penerapan Pertumbuhan) membuka absensi mandiri.', ?),
            (?, 'grade_posted', 'Nilai masuk: Latihan Soal Hukum Eksponen', 'Guru telah menilai tugas Anda dengan skor 92/100.', ?),
            (?, 'assignment_new', 'Tugas baru: Studi Kasus Pertumbuhan Eksponensial', 'Matematika - X IPA 1 menambahkan tugas baru.', ?)`,
    student1Id,
    `/kelas/${mathClassId}?tab=absensi`,
    student1Id,
    `/kelas/${mathClassId}?tab=tugas`,
    student1Id,
    `/kelas/${mathClassId}?tab=tugas`,
  );

  // 14. Sample Quiz
  const quiz1Id = (
    await execute(
      `INSERT INTO quizzes (class_id, session_id, title, description, duration_minutes, max_attempts, shuffle_questions, shuffle_options, show_result_mode, is_published, created_by)
       VALUES (?, ?, 'Kuis 1: Hukum Eksponen', 'Latihan singkat untuk menguji pemahaman sifat-sifat bilangan berpangkat dan persamaan eksponen dasar.', 15, 2, 1, 1, 'immediate', 1, ?)`,
      mathClassId,
      mSess1,
      teacher1Id,
    )
  ).lastInsertRowid;

  await execute(
    `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, options_json, correct_option, points, explanation)
     VALUES (?, 1, 'mcq', 'Hasil penyederhanaan dari 2^3 * 2^4 adalah ...', ?, 'B', 30, 'Gunakan sifat a^m * a^n = a^(m+n), sehingga 2^(3+4) = 2^7 = 128.')`,
    quiz1Id,
    JSON.stringify([
      { key: 'A', text: '64' },
      { key: 'B', text: '128' },
      { key: 'C', text: '256' },
      { key: 'D', text: '512' },
    ]),
  );

  await execute(
    `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, options_json, correct_option, points, explanation)
     VALUES (?, 2, 'mcq', 'Nilai dari (-5)^0 + 3^2 adalah ...', ?, 'C', 30, 'Setiap bilangan real selain 0 dipangkatkan 0 bernilai 1. Jadi 1 + 9 = 10.')`,
    quiz1Id,
    JSON.stringify([
      { key: 'A', text: '8' },
      { key: 'B', text: '9' },
      { key: 'C', text: '10' },
      { key: 'D', text: '11' },
    ]),
  );

  await execute(
    `INSERT INTO quiz_questions (quiz_id, order_index, type, prompt, options_json, correct_option, points, explanation)
     VALUES (?, 3, 'essay', 'Jelaskan secara singkat mengapa a^0 = 1 untuk setiap bilangan real a tidak sama dengan 0, disertai satu contoh.', '[]', NULL, 40, 'Karena a^m / a^m = a^(m-m) = a^0, dan bilangan bukan nol dibagi dirinya sendiri sama dengan 1.')`,
    quiz1Id,
  );

  void assign2;
  return true;
}

let readyPromise: Promise<void> | null = null;

export function ensureDatabaseReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = seedDatabaseIfEmpty()
      .then(() => undefined)
      .catch((err) => {
        readyPromise = null;
        throw err;
      });
  }
  return readyPromise;
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  seedDatabaseIfEmpty()
    .then((seeded) => {
      console.log(
        seeded ? 'RafiHub database seeded successfully.' : 'Database already contains data.',
      );
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed RafiHub database:', err);
      process.exit(1);
    });
}
