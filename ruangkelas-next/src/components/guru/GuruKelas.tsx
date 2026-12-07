"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { ASSESSMENT_KIND_META } from "@/lib/assessment";
import { CourseDiscussionTab } from "@/components/shared/CourseDiscussionTab";
import { CurriculumTree } from "@/components/shared/CurriculumTree";
import type { GuruBootstrap } from "@/types/lms";

type GuruClassTab = "modul" | "tugas" | "diskusi" | "siswa";

interface Props {
  data: GuruBootstrap;
  selectedClassId: string | null;
  onSelectClass: (id: string) => void;
  onCreateClass: () => void;
  onEditClass: (classId: string) => void;
  onOpenCategoryModal: () => void;
  onCreateTask: () => void;
  onEditTask: (taskId: string) => void;
  onOpenTaskGrading: (taskId: string) => void;
  onOpenModuleModal: (courseId: string, moduleId: string | null) => void;
  onOpenLessonModal: (moduleId: string, lessonId: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function GuruKelas({
  data,
  selectedClassId,
  onSelectClass,
  onCreateClass,
  onEditClass,
  onOpenCategoryModal,
  onCreateTask,
  onEditTask,
  onOpenTaskGrading,
  onOpenModuleModal,
  onOpenLessonModal,
  onRefresh,
  onToast,
}: Props) {
  const [tab, setTab] = useState<GuruClassTab>("modul");
  const [annText, setAnnText] = useState("");
  const [sending, setSending] = useState(false);

  const selected = data.classes.find((c) => c.id === selectedClassId) ?? data.classes[0] ?? null;

  async function handleDeleteCourse(courseId: string) {
    if (!confirm("Hapus kelas ini beserta seluruh modul, tugas, dan jadwal milik Anda?")) return;
    try {
      await apiFetch(`/api/guru/courses/${encodeURIComponent(courseId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Kelas berhasil dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus kelas.");
    }
  }

  if (!selected) {
    return (
      <div className="flex flex-col gap-[18px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">RUANG MENGAJAR</p>
            <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Kelas yang diajar</h1>
            <p className="text-[14px] text-[#56635b] mt-1">
              Kelola kelas, modul, asesmen, dan pantau progres siswa pada kelas milik Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
            <button
              type="button"
              onClick={onOpenCategoryModal}
              className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38] text-[#1e2c25] font-bold text-[13px] px-4 py-2.5 rounded-[10px] transition-colors cursor-pointer"
            >
              Kelola Kategori ({data.categories.length})
            </button>
            <button
              type="button"
              onClick={onCreateClass}
              className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-4 py-2.5 rounded-[10px] transition-colors cursor-pointer"
            >
              + Buat kelas pertama
            </button>
          </div>
        </div>
        <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-8 text-center flex flex-col items-center gap-3">
          <p className="text-[14px] text-[#56635b]">Belum ada kelas yang Anda ajar saat ini.</p>
          <button
            type="button"
            onClick={onCreateClass}
            className="px-4 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] cursor-pointer"
          >
            + Buat Kelas Baru
          </button>
        </div>
      </div>
    );
  }

  const classAnnouncements = data.announcements.filter((a) => a.courseId === selected.id);
  const classTasks = data.gradingQueue.filter((t) => t.courseId === selected.id);
  const pendingGrading = classTasks.reduce((sum, t) => sum + t.pendingCount, 0);
  const classDiscussions = data.discussions.filter((d) => d.courseId === selected.id);

  async function handleSendAnnouncement() {
    if (!selected) return;
    const message = annText.trim();
    if (!message) {
      onToast("Tulis isi pengumuman terlebih dahulu.");
      return;
    }
    setSending(true);
    try {
      await apiFetch("/api/guru/announcements", {
        method: "POST",
        body: JSON.stringify({ courseId: selected.id, message }),
      });
      setAnnText("");
      await onRefresh();
      onToast("Pengumuman kelas dikirim!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengirim pengumuman.");
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteAnnouncement(id: number) {
    if (!confirm("Hapus pengumuman ini?")) return;
    try {
      await apiFetch(`/api/guru/announcements/${id}`, { method: "DELETE" });
      await onRefresh();
      onToast("Pengumuman dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus pengumuman.");
    }
  }

  async function handleDeleteModule(modId: string) {
    if (!confirm("Hapus modul ini beserta seluruh pelajarannya dari kelas?")) return;
    try {
      await apiFetch(`/api/guru/modules/${encodeURIComponent(modId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Modul dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus modul.");
    }
  }

  async function handleDeleteLesson(lessonId: string) {
    if (!confirm("Hapus pelajaran ini dari modul?")) return;
    try {
      await apiFetch(`/api/guru/lessons/${encodeURIComponent(lessonId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Pelajaran dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus pelajaran.");
    }
  }

  async function handleDeleteTask(taskId: string) {
    if (!confirm("Hapus tugas ini beserta seluruh pengumpulan siswa?")) return;
    try {
      await apiFetch(`/api/guru/assignments/${encodeURIComponent(taskId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Tugas dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus tugas.");
    }
  }

  const sectionCards: {
    key: GuruClassTab;
    title: string;
    metric: string;
    subtitle: string;
    icon: string;
    iconBg: string;
    alert?: boolean;
  }[] = [
    {
      key: "modul",
      title: "Kurikulum & Materi",
      metric: `${selected.moduleCount} modul · ${selected.lessonCount} pelajaran`,
      subtitle: "Modul, pelajaran & drip content",
      icon: "/assets/ikon-stat-book.svg",
      iconBg: "bg-[#e5efe7]",
    },
    {
      key: "tugas",
      title: "Tugas Kelas",
      metric: pendingGrading > 0 ? `${pendingGrading} perlu dinilai` : `${classTasks.length} tugas`,
      subtitle: "Buat & nilai tugas",
      icon: "/assets/ikon-stat-task.svg",
      iconBg: "bg-[#faecd6]",
      alert: pendingGrading > 0,
    },
    {
      key: "diskusi",
      title: "Forum Diskusi",
      metric: `${classDiscussions.length} topik`,
      subtitle: "Jawab & moderasi",
      icon: "/assets/ikon-class-chat.svg",
      iconBg: "bg-[#eaecf5]",
    },
    {
      key: "siswa",
      title: "Siswa & Info",
      metric: `${selected.studentCount} siswa · ${selected.avgProgress}%`,
      subtitle: "Progres & pengumuman",
      icon: "/assets/ikon-people.svg",
      iconBg: "bg-[#eaf0dc]",
    },
  ];

  return (
    <div className="flex flex-col gap-[18px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">RUANG MENGAJAR</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Kelas yang diajar</h1>
          <p className="text-[14px] text-[#56635b] mt-1">
            Kelola kelas milik sendiri, susun modul &amp; tugas, koreksi pengumpulan, dan pantau progres siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          <button
            type="button"
            onClick={onOpenCategoryModal}
            className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38] text-[#1e2c25] font-bold text-[13px] px-4 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            Kelola Kategori ({data.categories.length})
          </button>
          <button
            type="button"
            onClick={onCreateClass}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-4 py-2.5 rounded-[10px] transition-colors cursor-pointer shrink-0"
          >
            + Buat kelas
          </button>
        </div>
      </div>

      {/* Pemilih Kelas (Ringkas & Jelas Mana yang Aktif) */}
      {data.classes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {data.classes.map((cls) => {
            const active = cls.id === selected.id;
            const clsPending = data.gradingQueue
              .filter((t) => t.courseId === cls.id)
              .reduce((s, t) => s + t.pendingCount, 0);
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onSelectClass(cls.id)}
                className={`px-3.5 py-2.5 rounded-[12px] border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                  active
                    ? "bg-[#1c3529] border-[#1c3529] text-white shadow-xs"
                    : "bg-[#fffdf8] border-[#dfd9c7] text-[#1e2c25] hover:border-[#214a38]/50"
                }`}
              >
                <span className="p-1.5 rounded-[7px] shrink-0" style={{ backgroundColor: cls.coverBg }}>
                  <img src={cls.icon} width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-[13px] leading-[1.2] truncate">{cls.title}</p>
                  <p className={`text-[10px] mt-0.5 ${active ? "text-[#dce6dd]" : "text-[#56635b]"}`}>
                    {cls.studentCount} siswa · {cls.moduleCount} modul
                    {clsPending > 0 ? ` · ${clsPending} belum dinilai` : ""}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Banner Ruang Kelas Terpilih */}
      <section className="chalk-banner rounded-[18px] p-[18px] md:p-[24px] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-[6px] bg-[#f7e49c] text-[#1c3529] font-bold text-[10px] tracking-[0.6px] uppercase">
              {selected.category}
            </span>
            <span className="text-[12px] text-[#dce6dd]">
              {selected.studentCount} siswa · Rata-rata progres {selected.avgProgress}%
            </span>
          </div>
          <h2 className="font-bold text-[22px] md:text-[26px] leading-[1.25] mt-1.5">{selected.title}</h2>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEditClass(selected.id)}
            className="bg-white/12 hover:bg-white/22 border border-white/25 text-white font-bold text-[12px] px-3 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            Edit kelas
          </button>
          <button
            type="button"
            onClick={() => handleDeleteCourse(selected.id)}
            className="bg-[#5e2323]/70 hover:bg-[#7a2c2c] border border-[#f7b8b8]/35 text-[#ffd2d2] font-bold text-[12px] px-3 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            Hapus kelas
          </button>
          <button
            type="button"
            onClick={() => onOpenModuleModal(selected.id, null)}
            className="bg-white/15 hover:bg-white/25 text-white font-bold text-[12px] px-3.5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            + Tambah modul
          </button>
          <button
            type="button"
            onClick={onCreateTask}
            className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[12px] px-3.5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            + Buat tugas
          </button>
        </div>
      </section>

      {/* 4 Kartu Navigasi Sekilas — Langsung Terlihat Semua Isi Kelas */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3" aria-label="Menu kelas guru">
        {sectionCards.map((card) => {
          const active = tab === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setTab(card.key)}
              className={`rounded-[14px] p-3 md:p-3.5 text-left transition-all flex items-start gap-2.5 md:gap-3 border cursor-pointer ${
                active
                  ? "bg-[#e5efe7] border-[#214a38] ring-1 ring-[#214a38]/25 shadow-xs"
                  : "bg-[#fffdf8] border-[#dfd9c7] hover:border-[#214a38]/45"
              }`}
            >
              <span className={`${card.iconBg} rounded-[9px] p-2 shrink-0 flex items-center justify-center`}>
                <img src={card.icon} width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </span>
              <div className="min-w-0 flex flex-col gap-0.5">
                <p className={`font-bold text-[13px] leading-[1.25] truncate ${active ? "text-[#1c3529]" : "text-[#1e2c25]"}`}>
                  {card.title}
                </p>
                <p className={`font-bold text-[11px] leading-[1.25] ${card.alert ? "text-[#8a541e]" : "text-[#214a38]"}`}>
                  {card.metric}
                </p>
                <p className="text-[10px] text-[#56635b] hidden sm:block truncate">{card.subtitle}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* TAB 1: KURIKULUM 3 TINGKAT (COURSE -> MODULE -> LESSON) */}
      {tab === "modul" && (
        <CurriculumTree
          title="Struktur Kurikulum (Modul & Pelajaran)"
          subtitle="Susun Modul (Level 2) dan Pelajaran multi-tipe: Teks/Markdown, Video, PDF, atau Embed beserta Drip Content."
          modules={selected.modules}
          onAddModule={() => onOpenModuleModal(selected.id, null)}
          onEditModule={(modId) => onOpenModuleModal(selected.id, modId)}
          onDeleteModule={handleDeleteModule}
          onAddLesson={(modId) => onOpenLessonModal(modId, null)}
          onEditLesson={(modId, lessonId) => onOpenLessonModal(modId, lessonId)}
          onDeleteLesson={handleDeleteLesson}
        />
      )}

      {/* TAB 2: TUGAS KELAS */}
      {tab === "tugas" && (
        <div className="flex flex-col gap-3">
          {classTasks.length > 0 ? (
            classTasks.map((t) => (
              <div
                key={t.id}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-[5px] text-[10px] font-bold ${ASSESSMENT_KIND_META[t.assessmentKind].badgeCls}`}>
                      {ASSESSMENT_KIND_META[t.assessmentKind].shortLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-[5px] bg-[#1c3529] text-[#f7e49c] font-bold text-[10px]">
                      KKM {t.passingGrade}
                    </span>
                    {t.pendingCount > 0 && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#faecd6] text-[#8a541e] font-bold text-[10px]">
                        {t.pendingCount} belum dinilai
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-[15px] text-[#1e2c25] truncate mt-1">{t.title}</h3>
                  <p className="text-[12px] text-[#56635b] mt-0.5">
                    {t.submitted}/{t.total} terkumpul · {t.passedCount} lulus · Tenggat {t.dueLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenTaskGrading(t.id)}
                    className="px-3.5 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] cursor-pointer"
                  >
                    Nilai
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTask(t.id)}
                    className="px-3 py-2 rounded-[9px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[12px] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(t.id)}
                    className="px-3 py-2 rounded-[9px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[12px] cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
              Belum ada tugas di kelas ini. Klik &quot;+ Buat tugas&quot; pada header kelas untuk menambahkan.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FORUM DISKUSI */}
      {tab === "diskusi" && (
        <CourseDiscussionTab
          courseId={selected.id}
          courseTitle={selected.title}
          currentUser={data.user}
          posts={classDiscussions}
          canModerate={true}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}

      {/* TAB 4: SISWA & PENGUMUMAN */}
      {tab === "siswa" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-[18px] items-start">
          <div className="lg:col-span-2 bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#dfd9c7]">
              <div>
                <h3 className="font-bold text-[17px] text-[#1e2c25]">Daftar Siswa</h3>
                <p className="text-[12px] text-[#56635b]">Progres belajar siswa secara realtime</p>
              </div>
              <span className="px-2.5 py-1 rounded-[7px] bg-[#e5efe7] text-[#214a38] font-bold text-[11px]">
                {selected.studentCount} siswa
              </span>
            </div>
            <div className="mt-1">
              {selected.roster.length > 0 ? (
                selected.roster.map((st) => (
                  <div key={st.id} className="flex flex-col gap-2 py-3.5 border-b border-[#dfd9c7] last:border-b-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-[8px] bg-[#f3efe2] border border-[#dfd9c7] text-[#214a38] font-bold text-[12px] flex items-center justify-center shrink-0">
                          {st.name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-[13px] text-[#1e2c25] truncate">{st.name}</p>
                          <p className="text-[11px] text-[#56635b] truncate">{st.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-[12px] text-[#214a38]">{st.progress}%</span>
                        <span
                          className={`px-2.5 py-1 rounded-[6px] text-[10px] font-bold ${
                            st.status === "Selesai" ? "bg-[#e5efe7] text-[#214a38]" : "bg-[#eaecf5] text-[#3f467a]"
                          }`}
                        >
                          {st.status}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#e8e3d3] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#214a38] transition-all"
                        style={{ width: `${st.progress}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#56635b]">
                      <span>
                        Materi: <strong className="text-[#1e2c25]">{st.doneLessons}/{st.totalLessons}</strong> selesai
                        {st.inProgressLessons > 0 ? ` (${st.inProgressLessons} sedang dipelajari)` : ""}
                      </span>
                      <span>·</span>
                      <span>
                        Tugas: <strong className="text-[#1e2c25]">{st.submittedTasks}/{st.totalTasks}</strong> terkumpul
                        {st.totalTasks > 0 ? ` · ${st.passedTasks} lulus KKM` : ""}
                      </span>
                      {st.avgScore !== null && (
                        <>
                          <span>·</span>
                          <span>
                            Rata-rata nilai: <strong className="text-[#214a38]">{st.avgScore}/100</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-4 text-[12px] text-[#56635b]">
                  Belum ada siswa terdaftar di kelas ini (pendaftaran peserta dikelola oleh Admin).
                </p>
              )}
            </div>
          </div>

          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
            <h3 className="font-bold text-[17px] text-[#1e2c25]">Pengumuman Kelas</h3>
            <textarea
              rows={3}
              value={annText}
              onChange={(e) => setAnnText(e.target.value)}
              placeholder={`Tulis pengumuman untuk siswa ${selected.title}...`}
              className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
            />
            <button
              type="button"
              disabled={sending}
              onClick={handleSendAnnouncement}
              className="w-full py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] transition-colors cursor-pointer"
            >
              Kirim Pengumuman
            </button>
            <div className="pt-2 border-t border-[#dfd9c7] flex flex-col gap-2">
              {classAnnouncements.length > 0 ? (
                classAnnouncements.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-[10px] bg-[#f3efe2] border border-[#dfd9c7] text-[12px] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[#1e2c25] font-medium">{a.message}</p>
                      <p className="text-[10px] text-[#56635b] mt-1">Dikirim {a.createdAt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(a.id)}
                      className="px-2 py-1 rounded-[6px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[10px] shrink-0 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-[12px] text-[#56635b]">Belum ada pengumuman untuk kelas ini.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
