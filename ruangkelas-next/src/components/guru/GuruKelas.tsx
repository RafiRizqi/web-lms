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

  const tabs: { key: GuruClassTab; label: string; count: number }[] = [
    { key: "modul", label: "Materi & Modul", count: selected.modules.length },
    { key: "tugas", label: "Tugas Kelas", count: classTasks.length },
    { key: "diskusi", label: "Forum Diskusi", count: classDiscussions.length },
    { key: "siswa", label: "Siswa & Pengumuman", count: selected.studentCount },
  ];

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">MANAJEMEN KELAS</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#142c2b] mt-1">Kelas yang diajar</h1>
          <p className="text-[14px] text-[#526965] mt-1">
            Kelola modul materi, tugas, forum diskusi, siswa, dan pengumuman di setiap kelas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start">
          <button
            type="button"
            onClick={() => onOpenModuleModal(selected.id, null)}
            className="bg-white border border-[#dde8e4] hover:border-[#11614f] text-[#142c2b] font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] transition-colors cursor-pointer"
          >
            + Tambah modul
          </button>
          <button
            type="button"
            onClick={onCreateTask}
            className="bg-[#11614f] hover:bg-[#104339] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] transition-colors cursor-pointer"
          >
            <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
            <span>Buat tugas</span>
          </button>
        </div>
      </div>

      {/* Pilihan Kelas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
        {data.classes.map((cls) => {
          const active = cls.id === selected.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => onSelectClass(cls.id)}
              className={`bg-white border rounded-[14px] p-[16px] text-left flex flex-col gap-3 transition-colors cursor-pointer ${
                active ? "border-[#11614f] ring-1 ring-[#11614f]/20" : "border-[#dde8e4] hover:border-[#11614f]/45"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="p-[9px] rounded-[9px]" style={{ backgroundColor: cls.coverBg }}>
                  <img src={cls.icon} width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
                </div>
                <span className="font-bold text-[10px] tracking-[0.8px] uppercase" style={{ color: cls.catColor }}>
                  {cls.category}
                </span>
              </div>
              <div>
                <h3 className="font-bold text-[15px] text-[#142c2b]">{cls.title}</h3>
                <p className="text-[12px] text-[#526965] mt-1">
                  {cls.studentCount} siswa · {cls.moduleCount} modul
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#526965] font-medium">Rata-rata progres</span>
                  <span className="font-bold text-[#11614f]">{cls.avgProgress}%</span>
                </div>
                <div className="bg-[#e6efec] h-[5px] rounded-[4px] w-full overflow-hidden">
                  <div className="bg-[#11614f] h-[5px] rounded-[4px]" style={{ width: `${cls.avgProgress}%` }} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Tab Ruang Kelas Guru */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3.5 py-2 rounded-[9px] text-[12px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
              tab === t.key
                ? "bg-[#11614f] text-white"
                : "bg-white border border-[#dde8e4] text-[#526965] hover:text-[#142c2b]"
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`px-1.5 rounded-[5px] text-[10px] ${
                tab === t.key ? "bg-white/20 text-white" : "bg-[#f6f8f9] text-[#526965]"
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* TAB 1: MATERI & MODUL */}
      {tab === "modul" && (
        <section className="bg-white border border-[#dde8e4] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#dde8e4]">
            <div>
              <h2 className="font-bold text-[17px] text-[#142c2b]">Materi &amp; Modul — {selected.title}</h2>
              <p className="text-[12px] text-[#526965]">Tambahkan, ubah, atau hapus modul yang langsung tampil di kelas siswa.</p>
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
                <div className="min-w-0">
                  <p className="font-bold text-[14px] text-[#142c2b] truncate">
                    {idx + 1}. {m.title}
                  </p>
                  <p className="text-[12px] text-[#526965] truncate">
                    {m.duration} · {m.summary}
                  </p>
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
                  <h3 className="font-bold text-[15px] text-[#142c2b] truncate">{t.title}</h3>
                  <p className="text-[12px] text-[#526965] mt-0.5">
                    {t.submitted}/{t.total} terkumpul · {t.pendingCount} belum dinilai · Tenggat {t.dueLabel}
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
              Belum ada tugas di kelas ini. Klik &quot;Buat tugas&quot; untuk menambahkan.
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
                <h2 className="font-bold text-[17px] text-[#142c2b]">Daftar Siswa — {selected.title}</h2>
                <p className="text-[12px] text-[#526965]">Data progres real-time dari database</p>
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
                          {st.email} · Progres: {st.doneModules}/{st.totalModules} modul ({st.progress}%)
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
            <h2 className="font-bold text-[17px] text-[#142c2b]">Pengumuman Kelas</h2>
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
