"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CourseDiscussionTab } from "@/components/shared/CourseDiscussionTab";
import { getCourseProgress } from "./SiswaDasbor";
import type { SiswaBootstrap } from "@/types/lms";

type CourseTab = "materi" | "tugas" | "diskusi" | "info";

interface Props {
  data: SiswaBootstrap;
  activeCourseId: string | null;
  activeModuleId: string | null;
  onSelectModule: (courseId: string, moduleId: string) => void;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SiswaMateri({
  data,
  activeCourseId,
  activeModuleId,
  onSelectModule,
  onBack,
  onRefresh,
  onToast,
}: Props) {
  const course = data.courses.find((c) => c.id === activeCourseId) ?? data.courses[0] ?? null;
  const modIdx = course ? Math.max(0, course.modules.findIndex((m) => m.id === activeModuleId)) : 0;
  const mod = course?.modules[modIdx] ?? null;

  const [tab, setTab] = useState<CourseTab>("materi");
  const [noteMap, setNoteMap] = useState<Record<string, string>>(data.notes);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeModIdRef = useRef<string | null>(mod?.id ?? null);

  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingTask, setSubmittingTask] = useState(false);

  useEffect(() => {
    setNoteMap(data.notes);
  }, [data.notes]);

  useEffect(() => {
    activeModIdRef.current = mod?.id ?? null;
    setSaveStatus("idle");
  }, [mod?.id]);

  if (!course) {
    return <div className="p-8 text-center text-[#56635b]">Belum ada kelas tersedia.</div>;
  }

  const prog = getCourseProgress(course);
  const courseTasks = data.assignments.filter((a) => a.courseId === course.id);
  const pendingTasksCount = courseTasks.filter((a) => !a.submission).length;
  const courseDiscussions = data.discussions.filter((d) => d.courseId === course.id);
  const courseAnnouncements = data.announcements.filter((a) => a.courseId === course.id);
  const activeTask = courseTasks.find((a) => a.id === openTaskId) ?? null;

  async function handleToggleComplete() {
    if (!mod) return;
    try {
      const res = await apiFetch<{ completed: boolean }>(`/api/student/modules/${encodeURIComponent(mod.id)}/toggle`, {
        method: "POST",
      });
      await onRefresh();
      onToast(res.completed ? "Modul ditandai selesai!" : "Status selesai modul dibatalkan");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal memperbarui progres.");
    }
  }

  function handleNoteChange(moduleId: string, text: string) {
    setNoteMap((prev) => ({ ...prev, [moduleId]: text }));
    setSaveStatus("saving");
    if (timersRef.current[moduleId]) clearTimeout(timersRef.current[moduleId]);
    timersRef.current[moduleId] = setTimeout(async () => {
      delete timersRef.current[moduleId];
      try {
        await apiFetch(`/api/student/modules/${encodeURIComponent(moduleId)}/note`, {
          method: "PUT",
          body: JSON.stringify({ note: text }),
        });
        if (activeModIdRef.current === moduleId) setSaveStatus("saved");
      } catch {
        if (activeModIdRef.current === moduleId) setSaveStatus("error");
      }
    }, 350);
  }

  async function handleSubmitCourseTask() {
    if (!activeTask) return;
    const trimmed = answerDraft.trim();
    if (!trimmed) {
      onToast("Tuliskan jawabanmu terlebih dahulu.");
      return;
    }
    if (activeTask.submission && activeTask.submission.score !== null) {
      if (!confirm("Tugas ini sudah dinilai. Memperbarui jawaban akan menghapus nilai sebelumnya. Lanjutkan?")) {
        return;
      }
    }
    setSubmittingTask(true);
    try {
      await apiFetch(`/api/student/assignments/${encodeURIComponent(activeTask.id)}/submit`, {
        method: "POST",
        body: JSON.stringify({ answer: trimmed }),
      });
      await onRefresh();
      onToast("Tugas berhasil dikirim!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengirim tugas.");
    } finally {
      setSubmittingTask(false);
    }
  }

  const sectionCards: {
    key: CourseTab;
    title: string;
    metric: string;
    subtitle: string;
    icon: string;
    iconBg: string;
    alert?: boolean;
  }[] = [
    {
      key: "materi",
      title: "Materi & Modul",
      metric: `${prog.done}/${prog.total} selesai`,
      subtitle: "Baca materi & catatan",
      icon: "/assets/ikon-stat-book.svg",
      iconBg: "bg-[#e5efe7]",
    },
    {
      key: "tugas",
      title: "Tugas Kelas",
      metric: pendingTasksCount > 0 ? `${pendingTasksCount} belum dikumpul` : `${courseTasks.length} tugas`,
      subtitle: "Kerjakan & lihat nilai",
      icon: "/assets/ikon-stat-task.svg",
      iconBg: "bg-[#faecd6]",
      alert: pendingTasksCount > 0,
    },
    {
      key: "diskusi",
      title: "Forum Diskusi",
      metric: `${courseDiscussions.length} topik`,
      subtitle: "Tanya jawab realtime",
      icon: "/assets/ikon-class-chat.svg",
      iconBg: "bg-[#eaecf5]",
    },
    {
      key: "info",
      title: "Pengumuman",
      metric: `${courseAnnouncements.length} info`,
      subtitle: "Info & detail kelas",
      icon: "/assets/ikon-bell.svg",
      iconBg: "bg-[#eaf0dc]",
    },
  ];

  return (
    <div className="flex flex-col gap-[18px] px-[16px] py-[20px] md:px-[28px] md:pt-[24px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      {/* Breadcrumb Kembali */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-[13px] font-bold text-[#214a38] hover:underline self-start cursor-pointer"
      >
        ← Kembali ke daftar Kelas saya
      </button>

      {/* Banner Ringkas Ruang Kelas */}
      <section className="chalk-banner rounded-[18px] p-[18px] md:p-[24px] text-white flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-[6px] bg-[#f7e49c] text-[#1c3529] font-bold text-[10px] tracking-[0.6px] uppercase">
                {course.category}
              </span>
              <span className="text-[12px] text-[#dce6dd]">
                Pengajar: <strong className="text-white">{course.instructor}</strong> · {course.duration}
              </span>
            </div>
            <h1 className="font-bold text-[22px] md:text-[28px] leading-[1.25] mt-1.5">{course.title}</h1>
          </div>
          <div className="w-full md:w-[220px] shrink-0 flex flex-col gap-1.5 bg-white/10 rounded-[12px] p-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#dce6dd]">Progres modul</span>
              <span className="font-bold text-[#f7e49c]">{prog.percent}%</span>
            </div>
            <div className="bg-[#3c5b4b] h-[6px] rounded-[4px] w-full overflow-hidden">
              <div className="bg-[#f7e49c] h-[6px] rounded-[4px] transition-all duration-300" style={{ width: `${prog.percent}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Kartu Navigasi Sekilas — Langsung Terlihat Semua Isi Kelas */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3" aria-label="Menu ruang kelas">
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
                <p
                  className={`font-bold text-[11px] leading-[1.25] ${
                    card.alert ? "text-[#8a541e]" : active ? "text-[#214a38]" : "text-[#214a38]"
                  }`}
                >
                  {card.metric}
                </p>
                <p className="text-[10px] text-[#56635b] hidden sm:block truncate">{card.subtitle}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* TAB 1: MATERI & MODUL */}
      {tab === "materi" &&
        (mod ? (
          <div className="flex flex-col xl:flex-row gap-[20px] items-start w-full">
            <aside className="w-full xl:w-[310px] shrink-0 bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[16px] flex flex-col gap-[12px] xl:order-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#1e2c25]">Daftar Modul ({course.modules.length})</span>
                <span className="font-bold text-[#214a38]">
                  {prog.done}/{prog.total} selesai
                </span>
              </div>
              <div className="flex flex-col gap-[8px]">
                {course.modules.map((m, idx) => {
                  const active = m.id === mod.id;
                  const done = course.completedModuleIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectModule(course.id, m.id)}
                      className={`w-full text-left p-[11px] rounded-[10px] border transition-colors flex items-start gap-[10px] cursor-pointer ${
                        active
                          ? "bg-[#e5efe7] border-[#214a38]/40 text-[#1e2c25]"
                          : "bg-[#fffdf8] border-[#dfd9c7] hover:bg-[#f3efe2] text-[#56635b]"
                      }`}
                    >
                      <span
                        className={`w-[22px] h-[22px] rounded-[6px] shrink-0 flex items-center justify-center text-[11px] font-bold ${
                          done ? "bg-[#214a38] text-white" : active ? "bg-[#fffdf8] text-[#214a38]" : "bg-[#f5f2e8] text-[#56635b]"
                        }`}
                      >
                        {done ? "✓" : idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-[13px] leading-[1.3] ${active ? "text-[#1c3529]" : "text-[#1e2c25]"}`}>
                          {m.title}
                        </p>
                        <p className="text-[11px] text-[#56635b] mt-0.5">{m.duration}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            <article className="flex-1 min-w-0 w-full bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] overflow-hidden xl:order-1">
              <div className="px-[20px] py-[18px] md:px-[24px] border-b border-[#dfd9c7] bg-[#f3efe2]">
                <p className="font-bold text-[11px] tracking-[1px] text-[#214a38] uppercase">
                  MODUL {modIdx + 1} DARI {course.modules.length} · {mod.duration}
                </p>
                <h2 className="font-bold text-[20px] md:text-[24px] leading-[1.25] text-[#1e2c25] mt-1">{mod.title}</h2>
                <p className="text-[13px] text-[#56635b] mt-1">{mod.summary}</p>
              </div>

              <div className="p-[20px] md:p-[24px] flex flex-col gap-5">
                <div className="flex flex-col gap-3.5">
                  {mod.paragraphs.map((p, i) => (
                    <p key={i} className="text-[14px] leading-[1.65] text-[#1e2c25]">
                      {p}
                    </p>
                  ))}
                </div>

                <div className="bg-[#f3efe2] border border-[#dfd9c7] rounded-[12px] p-4">
                  <p className="font-bold text-[12px] tracking-[0.6px] uppercase text-[#214a38] mb-2.5">Poin Penting</p>
                  <ul className="flex flex-col gap-2">
                    {mod.points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-[13px] leading-[1.5] text-[#1e2c25]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#214a38] mt-2 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {mod.tip && (
                  <div className="bg-[#e5efe7]/60 border border-[#214a38]/20 rounded-[12px] p-4 text-[13px] leading-[1.5] text-[#1c3529] font-medium">
                    {mod.tip}
                  </div>
                )}

                <div className="pt-4 border-t border-[#dfd9c7] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={modIdx === 0}
                    onClick={() => onSelectModule(course.id, course.modules[modIdx - 1].id)}
                    className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-[13px] font-semibold text-[#1e2c25] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    ← Sebelumnya
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleComplete}
                    className={`px-4 py-2.5 rounded-[10px] font-bold text-[13px] transition-colors cursor-pointer ${
                      course.completedModuleIds.includes(mod.id)
                        ? "bg-[#e5efe7] text-[#214a38] border border-[#214a38]/30 hover:bg-[#d5e5d8]"
                        : "bg-[#214a38] text-white hover:bg-[#1c3529]"
                    }`}
                  >
                    {course.completedModuleIds.includes(mod.id) ? "✓ Modul selesai (Batalkan)" : "Tandai modul selesai"}
                  </button>
                  <button
                    type="button"
                    disabled={modIdx === course.modules.length - 1}
                    onClick={() => onSelectModule(course.id, course.modules[modIdx + 1].id)}
                    className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-[13px] font-semibold text-[#1e2c25] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Selanjutnya →
                  </button>
                </div>

                <div className="pt-4 border-t border-[#dfd9c7] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="lesson-note-input" className="font-bold text-[13px] text-[#1e2c25]">
                      Catatan Pribadi
                    </label>
                    <span
                      className={`text-[11px] font-medium ${
                        saveStatus === "saved" ? "text-[#214a38] font-semibold" : "text-[#56635b]"
                      }`}
                    >
                      {saveStatus === "saving"
                        ? "Menyimpan..."
                        : saveStatus === "saved"
                        ? "Tersimpan di database"
                        : saveStatus === "error"
                        ? "Gagal menyimpan catatan"
                        : "Tersimpan otomatis"}
                    </span>
                  </div>
                  <textarea
                    id="lesson-note-input"
                    rows={3}
                    value={noteMap[mod.id] ?? ""}
                    onChange={(e) => handleNoteChange(mod.id, e.target.value)}
                    placeholder="Tulis ringkasan atau pertanyaanmu untuk modul ini..."
                    className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] placeholder-[#56635b] focus:outline-none focus:border-[#214a38]"
                  />
                </div>
              </div>
            </article>
          </div>
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
            Belum ada modul materi di kelas ini. Guru akan menambahkan modul segera.
          </div>
        ))}

      {/* TAB 2: TUGAS KELAS */}
      {tab === "tugas" && (
        <div className="flex flex-col gap-4">
          {activeTask && (
            <section className="bg-[#fffdf8] border border-[#214a38]/40 rounded-[16px] p-[20px] flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block bg-[#e5efe7] text-[#214a38] text-[10px] font-bold px-2 py-1 rounded-[6px]">
                    PENGUMPULAN TUGAS
                  </span>
                  <h2 className="font-bold text-[18px] text-[#1e2c25] mt-1">{activeTask.title}</h2>
                  <p className="text-[12px] text-[#56635b]">Tenggat: {activeTask.dueLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenTaskId(null)}
                  className="text-[12px] font-bold text-[#56635b] hover:text-[#1e2c25] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              <p className="text-[13px] leading-[1.6] text-[#1e2c25]">{activeTask.description}</p>
              {activeTask.submission && activeTask.submission.score !== null && (
                <div className="bg-[#1c3529] text-white rounded-[12px] p-4 flex flex-col gap-1">
                  <p className="text-[11px] font-bold tracking-[1px] text-[#f7e49c] uppercase">HASIL PENILAIAN GURU</p>
                  <p className="text-[20px] font-bold">Nilai: {activeTask.submission.score} / 100</p>
                  {activeTask.submission.feedback && (
                    <p className="text-[13px] text-[#dce6dd] mt-1">Catatan guru: {activeTask.submission.feedback}</p>
                  )}
                </div>
              )}
              <textarea
                rows={4}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Tulis jawaban tugasmu di sini..."
                className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-[#56635b]">
                  {activeTask.submission ? `Dikumpulkan: ${activeTask.submission.submittedAt}` : "Belum dikumpulkan"}
                </span>
                <button
                  type="button"
                  disabled={submittingTask}
                  onClick={handleSubmitCourseTask}
                  className="bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] px-5 py-2.5 rounded-[10px] cursor-pointer"
                >
                  {activeTask.submission ? "Perbarui Jawaban" : "Kumpulkan Tugas"}
                </button>
              </div>
            </section>
          )}

          {courseTasks.length > 0 ? (
            courseTasks.map((task) => {
              const sub = task.submission;
              const isGraded = sub !== null && sub.score !== null;
              return (
                <div
                  key={task.id}
                  className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="bg-[#e5efe7] text-[#214a38] px-2 py-0.5 rounded-[6px] font-semibold text-[10px]">
                        {task.type}
                      </span>
                      <span className="text-[11px] text-[#56635b]">Tenggat: {task.dueLabel}</span>
                    </div>
                    <h3 className="font-bold text-[15px] text-[#1e2c25]">{task.title}</h3>
                    <p className="text-[12px] text-[#56635b]">{task.description}</p>
                    <p className={`text-[11px] font-semibold ${isGraded ? "text-[#214a38]" : sub ? "text-[#8a541e]" : "text-[#8a541e]"}`}>
                      {isGraded ? `Nilai: ${sub.score}/100` : sub ? "Terkumpul · Menunggu penilaian guru" : "Belum dikumpulkan"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTaskId(task.id);
                      setAnswerDraft(sub?.answer ?? "");
                    }}
                    className={`px-4 py-2.5 rounded-[10px] font-bold text-[12px] shrink-0 cursor-pointer ${
                      sub ? "bg-[#e5efe7] text-[#214a38] hover:bg-[#d5e5d8]" : "bg-[#214a38] text-white hover:bg-[#1c3529]"
                    }`}
                  >
                    {sub ? "Lihat Jawaban" : "Kerjakan & Kumpulkan"}
                  </button>
                </div>
              );
            })
          ) : (
            <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
              Belum ada tugas pada kelas ini.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FORUM DISKUSI */}
      {tab === "diskusi" && (
        <CourseDiscussionTab
          courseId={course.id}
          courseTitle={course.title}
          currentUser={data.user}
          posts={courseDiscussions}
          canModerate={false}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      )}

      {/* TAB 4: PENGUMUMAN & INFO */}
      {tab === "info" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[20px] flex flex-col gap-3">
            <h2 className="font-bold text-[16px] text-[#1e2c25]">Tentang Kelas</h2>
            <p className="text-[13px] leading-[1.6] text-[#56635b]">{course.description}</p>
            <div className="pt-2 border-t border-[#dfd9c7] text-[12px] text-[#56635b] flex flex-col gap-1">
              <p>
                <strong className="text-[#1e2c25]">Pengajar:</strong> {course.instructor}
              </p>
              <p>
                <strong className="text-[#1e2c25]">Kategori:</strong> {course.category}
              </p>
              <p>
                <strong className="text-[#1e2c25]">Estimasi Durasi:</strong> {course.duration}
              </p>
            </div>
          </section>

          <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[20px] flex flex-col gap-3">
            <h2 className="font-bold text-[16px] text-[#1e2c25]">Pengumuman Kelas ({courseAnnouncements.length})</h2>
            {courseAnnouncements.length > 0 ? (
              courseAnnouncements.map((a) => (
                <div key={a.id} className="p-3 rounded-[10px] bg-[#f3efe2] border border-[#dfd9c7]">
                  <p className="text-[13px] font-medium text-[#1e2c25]">{a.message}</p>
                  <p className="text-[11px] text-[#56635b] mt-1">
                    {a.authorName} · {a.createdAt}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-[#56635b]">Belum ada pengumuman dari guru untuk kelas ini.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
