"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { CourseDiscussionTab } from "@/components/shared/CourseDiscussionTab";
import type { GuruBootstrap } from "@/types/lms";

type GuruClassTab = "modul" | "tugas" | "diskusi" | "siswa";

interface Props {
  data: GuruBootstrap;
  selectedClassId: string | null;
  onSelectClass: (id: string) => void;
  onCreateTask: () => void;
  onEditTask: (taskId: string) => void;
  onOpenTaskGrading: (taskId: string) => void;
  onOpenModuleModal: (courseId: string, moduleId: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function GuruKelas({
  data,
  selectedClassId,
  onSelectClass,
  onCreateTask,
  onEditTask,
  onOpenTaskGrading,
  onOpenModuleModal,
  onRefresh,
  onToast,
}: Props) {
  const [tab, setTab] = useState<GuruClassTab>("modul");
  const [annText, setAnnText] = useState("");
  const [sending, setSending] = useState(false);

  const selected = data.classes.find((c) => c.id === selectedClassId) ?? data.classes[0] ?? null;
  if (!selected) {
    return <div className="p-8 text-center text-[#526965]">Belum ada kelas yang diajar.</div>;
  }

  const classAnnouncements = data.announcements.filter((a) => a.courseId === selected.id);
  const classTasks = data.gradingQueue.filter((t) => t.courseId === selected.id);
  const pendingGrading = classTasks.reduce((sum, t) => sum + t.pendingCount, 0);
  const classDiscussions = data.discussions.filter((d) => d.courseId === selected.id);

  async function handleSendAnnouncement() {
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
    if (!confirm("Hapus modul ini dari kelas?")) return;
    try {
      await apiFetch(`/api/guru/modules/${encodeURIComponent(modId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Modul dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus modul.");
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
      title: "Materi & Modul",
      metric: `${selected.modules.length} modul`,
      subtitle: "Tambah & ubah materi",
      icon: "/assets/ikon-stat-book.svg",
      iconBg: "bg-[#ddf1e9]",
    },
    {
      key: "tugas",
      title: "Tugas Kelas",
      metric: pendingGrading > 0 ? `${pendingGrading} perlu dinilai` : `${classTasks.length} tugas`,
      subtitle: "Buat & nilai tugas",
      icon: "/assets/ikon-stat-task.svg",
      iconBg: "bg-[#fceddd]",
      alert: pendingGrading > 0,
    },
    {
      key: "diskusi",
      title: "Forum Diskusi",
      metric: `${classDiscussions.length} topik`,
      subtitle: "Jawab & moderasi",
      icon: "/assets/ikon-class-chat.svg",
      iconBg: "bg-[#e9eaf8]",
    },
    {
      key: "siswa",
      title: "Siswa & Info",
      metric: `${selected.studentCount} siswa · ${selected.avgProgress}%`,
      subtitle: "Progres & pengumuman",
      icon: "/assets/ikon-people.svg",
      iconBg: "bg-[#e9f2d9]",
    },
  ];

  return (
    <div className="flex flex-col gap-[18px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      {/* Header Halaman */}
      <div>
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">RUANG MENGAJAR</p>
        <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#142c2b] mt-1">Kelas yang diajar</h1>
        <p className="text-[14px] text-[#526965] mt-1">
          Pilih kelas di bawah untuk langsung melihat dan mengelola modul, tugas, forum diskusi, dan siswa.
        </p>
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
                    ? "bg-[#104339] border-[#104339] text-white shadow-xs"
                    : "bg-white border-[#dde8e4] text-[#142c2b] hover:border-[#11614f]/50"
                }`}
              >
                <span className="p-1.5 rounded-[7px] shrink-0" style={{ backgroundColor: cls.coverBg }}>
                  <img src={cls.icon} width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-[13px] leading-[1.2] truncate">{cls.title}</p>
                  <p className={`text-[10px] mt-0.5 ${active ? "text-[#d7e9e3]" : "text-[#526965]"}`}>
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
      <section className="bg-[#104339] rounded-[18px] p-[18px] md:p-[24px] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded-[6px] bg-[#e3f58e] text-[#104339] font-bold text-[10px] tracking-[0.6px] uppercase">
              {selected.category}
            </span>
            <span className="text-[12px] text-[#d7e9e3]">
              {selected.studentCount} siswa · Rata-rata progres {selected.avgProgress}%
            </span>
          </div>
          <h2 className="font-bold text-[22px] md:text-[26px] leading-[1.25] mt-1.5">{selected.title}</h2>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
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
            className="bg-[#e3f58e] hover:bg-[#d7eb76] text-[#104339] font-bold text-[12px] px-3.5 py-2.5 rounded-[10px] transition-colors cursor-pointer"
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
                  ? "bg-[#ddf1e9] border-[#11614f] ring-1 ring-[#11614f]/25 shadow-xs"
                  : "bg-white border-[#dde8e4] hover:border-[#11614f]/45"
              }`}
            >
              <span className={`${card.iconBg} rounded-[9px] p-2 shrink-0 flex items-center justify-center`}>
                <img src={card.icon} width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </span>
              <div className="min-w-0 flex flex-col gap-0.5">
                <p className={`font-bold text-[13px] leading-[1.25] truncate ${active ? "text-[#104339]" : "text-[#142c2b]"}`}>
                  {card.title}
                </p>
                <p className={`font-bold text-[11px] leading-[1.25] ${card.alert ? "text-[#805023]" : "text-[#11614f]"}`}>
                  {card.metric}
                </p>
                <p className="text-[10px] text-[#526965] hidden sm:block truncate">{card.subtitle}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* TAB 1: MATERI & MODUL */}
      {tab === "modul" && (
        <section className="bg-white border border-[#dde8e4] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#dde8e4]">
            <div>
              <h3 className="font-bold text-[17px] text-[#142c2b]">Daftar Materi &amp; Modul</h3>
              <p className="text-[12px] text-[#526965]">Modul di sini tampil realtime pada ruang belajar siswa.</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenModuleModal(selected.id, null)}
              className="px-3.5 py-2 rounded-[9px] bg-[#11614f] hover:bg-[#104339] text-white font-bold text-[12px] cursor-pointer"
            >
              + Tambah Modul
            </button>
          </div>
          {selected.modules.length > 0 ? (
            selected.modules.map((m, idx) => (
              <div key={m.id} className="flex items-center justify-between gap-3 py-3 border-b border-[#dde8e4] last:border-b-0">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-[7px] bg-[#ddf1e9] text-[#11614f] font-bold text-[12px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[14px] text-[#142c2b] truncate">{m.title}</p>
                    <p className="text-[12px] text-[#526965] truncate">
                      {m.duration} · {m.summary}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenModuleModal(selected.id, m.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-[#dde8e4] hover:bg-[#f7faf9] text-[#142c2b] font-bold text-[11px] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteModule(m.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="py-4 text-[13px] text-[#526965]">Belum ada modul di kelas ini. Klik &quot;+ Tambah Modul&quot; untuk memulai.</p>
          )}
        </section>
      )}

      {/* TAB 2: TUGAS KELAS */}
      {tab === "tugas" && (
        <div className="flex flex-col gap-3">
          {classTasks.length > 0 ? (
            classTasks.map((t) => (
              <div
                key={t.id}
                className="bg-white border border-[#dde8e4] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-[15px] text-[#142c2b] truncate">{t.title}</h3>
                    {t.pendingCount > 0 && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#fceddd] text-[#805023] font-bold text-[10px]">
                        {t.pendingCount} belum dinilai
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#526965] mt-0.5">
                    {t.submitted}/{t.total} terkumpul · Tenggat {t.dueLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenTaskGrading(t.id)}
                    className="px-3.5 py-2 rounded-[9px] bg-[#ddf1e9] hover:bg-[#cde9de] text-[#11614f] font-bold text-[12px] cursor-pointer"
                  >
                    Nilai
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTask(t.id)}
                    className="px-3 py-2 rounded-[9px] border border-[#dde8e4] hover:bg-[#f7faf9] text-[#142c2b] font-bold text-[12px] cursor-pointer"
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
            <div className="bg-white border border-[#dde8e4] rounded-[14px] p-8 text-center text-[13px] text-[#526965]">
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
          <div className="lg:col-span-2 bg-white border border-[#dde8e4] rounded-[16px] p-[18px] md:p-[22px]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#dde8e4]">
              <div>
                <h3 className="font-bold text-[17px] text-[#142c2b]">Daftar Siswa</h3>
                <p className="text-[12px] text-[#526965]">Progres belajar siswa secara realtime</p>
              </div>
              <span className="px-2.5 py-1 rounded-[7px] bg-[#ddf1e9] text-[#11614f] font-bold text-[11px]">
                {selected.studentCount} siswa
              </span>
            </div>
            <div className="mt-1">
              {selected.roster.length > 0 ? (
                selected.roster.map((st) => (
                  <div key={st.id} className="flex items-center justify-between gap-3 py-3 border-b border-[#dde8e4] last:border-b-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-[8px] bg-[#f5faf8] border border-[#dde8e4] text-[#11614f] font-bold text-[12px] flex items-center justify-center shrink-0">
                        {st.name.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[13px] text-[#142c2b] truncate">{st.name}</p>
                        <p className="text-[11px] text-[#526965]">
                          {st.email} · {st.doneModules}/{st.totalModules} modul ({st.progress}%)
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-[6px] text-[10px] font-bold shrink-0 ${
                        st.status === "Selesai" ? "bg-[#ddf1e9] text-[#11614f]" : "bg-[#e9eaf8] text-[#493e91]"
                      }`}
                    >
                      {st.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="py-4 text-[12px] text-[#526965]">Belum ada siswa terdaftar di kelas ini.</p>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#dde8e4] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
            <h3 className="font-bold text-[17px] text-[#142c2b]">Pengumuman Kelas</h3>
            <textarea
              rows={3}
              value={annText}
              onChange={(e) => setAnnText(e.target.value)}
              placeholder={`Tulis pengumuman untuk siswa ${selected.title}...`}
              className="w-full rounded-[10px] border border-[#dde8e4] bg-[#f7faf9] p-3 text-[13px] text-[#142c2b] focus:outline-none focus:border-[#11614f]"
            />
            <button
              type="button"
              disabled={sending}
              onClick={handleSendAnnouncement}
              className="w-full py-2.5 rounded-[10px] bg-[#11614f] hover:bg-[#104339] disabled:opacity-50 text-white font-bold text-[13px] transition-colors cursor-pointer"
            >
              Kirim Pengumuman
            </button>
            <div className="pt-2 border-t border-[#dde8e4] flex flex-col gap-2">
              {classAnnouncements.length > 0 ? (
                classAnnouncements.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded-[10px] bg-[#f7faf9] border border-[#dde8e4] text-[12px] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[#142c2b] font-medium">{a.message}</p>
                      <p className="text-[10px] text-[#526965] mt-1">Dikirim {a.createdAt}</p>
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
                <p className="text-[12px] text-[#526965]">Belum ada pengumuman untuk kelas ini.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
