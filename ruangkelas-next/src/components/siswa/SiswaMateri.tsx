"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CONTENT_TYPE_META } from "@/lib/drip";
import { formatSecondsMmSs } from "@/lib/format";
import { CourseDiscussionTab } from "@/components/shared/CourseDiscussionTab";
import { LessonContentRenderer } from "@/components/shared/LessonContentRenderer";
import { getCourseProgress } from "./SiswaDasbor";
import type { SiswaBootstrap, SiswaLesson, SiswaModule } from "@/types/lms";

type CourseTab = "materi" | "tugas" | "diskusi" | "info";

interface Props {
  data: SiswaBootstrap;
  activeCourseId: string | null;
  activeLessonId: string | null;
  onSelectLesson: (courseId: string, lessonId: string, isLocked?: boolean) => void;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function SiswaMateri({
  data,
  activeCourseId,
  activeLessonId,
  onSelectLesson,
  onBack,
  onRefresh,
  onToast,
}: Props) {
  const course = data.courses.find((c) => c.id === activeCourseId) ?? data.courses[0] ?? null;

  const flatEntries: { mod: SiswaModule; modIdx: number; lesson: SiswaLesson }[] = course
    ? course.modules.flatMap((mod, modIdx) => mod.lessons.map((lesson) => ({ mod, modIdx, lesson })))
    : [];

  const activeIndex = Math.max(
    0,
    flatEntries.findIndex((e) => e.lesson.id === activeLessonId)
  );
  const currentEntry = flatEntries[activeIndex] ?? null;
  const currentMod = currentEntry?.mod ?? null;
  const currentLesson = currentEntry?.lesson ?? null;

  const [tab, setTab] = useState<CourseTab>("materi");
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>(data.notes);
  const [videoPosMap, setVideoPosMap] = useState<Record<string, { seconds: number; duration: number | null }>>({});
  const [videoSyncState, setVideoSyncState] = useState<"idle" | "saving" | "saved">("idle");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeLessonIdRef = useRef<string | null>(currentLesson?.id ?? null);
  const markedActiveRef = useRef<Record<string, boolean>>({});

  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingTask, setSubmittingTask] = useState(false);

  useEffect(() => {
    setNoteMap(data.notes);
  }, [data.notes]);

  useEffect(() => {
    const next: Record<string, { seconds: number; duration: number | null }> = {};
    for (const c of data.courses) {
      for (const m of c.modules) {
        for (const l of m.lessons) {
          next[l.id] = { seconds: l.lastVideoSeconds, duration: l.videoDurationSecs };
        }
      }
    }
    setVideoPosMap(next);
  }, [data.courses]);

  useEffect(() => {
    activeLessonIdRef.current = currentLesson?.id ?? null;
    setSaveStatus("idle");
    setVideoSyncState("idle");

    if (
      currentLesson &&
      !currentLesson.isLocked &&
      currentLesson.progressStatus === "not_started" &&
      !markedActiveRef.current[currentLesson.id]
    ) {
      markedActiveRef.current[currentLesson.id] = true;
      apiFetch(`/api/student/lessons/${encodeURIComponent(currentLesson.id)}/active`, {
        method: "POST",
      })
        .then(() => onRefresh())
        .catch(() => {});
    }
  }, [currentLesson?.id, currentLesson?.isLocked, currentLesson?.progressStatus, onRefresh]);

  if (!course) {
    return <div className="p-8 text-center text-[#56635b]">Belum ada kelas tersedia.</div>;
  }

  const prog = getCourseProgress(course);
  const courseTasks = data.assignments.filter((a) => a.courseId === course.id);
  const pendingTasksCount = courseTasks.filter((a) => !a.submission).length;
  const courseDiscussions = data.discussions.filter((d) => d.courseId === course.id);
  const courseAnnouncements = data.announcements.filter((a) => a.courseId === course.id);
  const activeTask = courseTasks.find((a) => a.id === openTaskId) ?? null;

  async function handleVideoProgress(
    lessonId: string,
    seconds: number,
    durationSecs: number | null,
    opts?: { completed?: boolean; immediate?: boolean }
  ) {
    setVideoPosMap((prev) => ({
      ...prev,
      [lessonId]: {
        seconds,
        duration: durationSecs ?? prev[lessonId]?.duration ?? null,
      },
    }));

    const payloadObj: Record<string, unknown> = {
      lastVideoSeconds: seconds,
    };
    if (durationSecs !== null) payloadObj.videoDurationSecs = durationSecs;
    if (opts?.completed) payloadObj.status = "completed";
    const jsonBody = JSON.stringify(payloadObj);

    const url = `/api/student/lessons/${encodeURIComponent(lessonId)}/progress`;
    if (
      opts?.immediate &&
      typeof document !== "undefined" &&
      document.visibilityState === "hidden" &&
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function"
    ) {
      const blob = new Blob([jsonBody], { type: "application/json" });
      navigator.sendBeacon(url, blob);
      return;
    }

    if (activeLessonIdRef.current === lessonId) {
      setVideoSyncState("saving");
    }

    try {
      await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: jsonBody,
        keepalive: Boolean(opts?.immediate),
      });
      if (activeLessonIdRef.current === lessonId) {
        setVideoSyncState("saved");
      }
      if (opts?.completed) {
        await onRefresh();
        onToast("Video selesai ditonton! Pelajaran otomatis ditandai selesai.");
      }
    } catch {
      if (activeLessonIdRef.current === lessonId) {
        setVideoSyncState("idle");
      }
    }
  }

  async function handleToggleComplete() {
    if (!currentLesson || currentLesson.isLocked) return;
    try {
      const res = await apiFetch<{ completed: boolean }>(
        `/api/student/lessons/${encodeURIComponent(currentLesson.id)}/toggle`,
        { method: "POST" }
      );
      await onRefresh();
      onToast(res.completed ? "Pelajaran selesai! Materi lanjutan diperbarui." : "Status selesai pelajaran dibatalkan");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal memperbarui progres.");
    }
  }

  function handleNoteChange(lessonId: string, text: string) {
    setNoteMap((prev) => ({ ...prev, [lessonId]: text }));
    setSaveStatus("saving");
    if (timersRef.current[lessonId]) clearTimeout(timersRef.current[lessonId]);
    timersRef.current[lessonId] = setTimeout(async () => {
      delete timersRef.current[lessonId];
      try {
        await apiFetch(`/api/student/lessons/${encodeURIComponent(lessonId)}/note`, {
          method: "PUT",
          body: JSON.stringify({ note: text }),
        });
        if (activeLessonIdRef.current === lessonId) setSaveStatus("saved");
      } catch {
        if (activeLessonIdRef.current === lessonId) setSaveStatus("error");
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
      title: "Materi & Pelajaran",
      metric: `${prog.done}/${prog.total} selesai`,
      subtitle: `${course.modules.length} modul terstruktur`,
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
                Pengajar: <strong className="text-white">{course.instructor}</strong> · {course.modules.length} modul · {prog.total} pelajaran · {course.duration}
              </span>
            </div>
            <h1 className="font-bold text-[22px] md:text-[28px] leading-[1.25] mt-1.5">{course.title}</h1>
          </div>
          <div className="w-full md:w-[220px] shrink-0 flex flex-col gap-1.5 bg-white/10 rounded-[12px] p-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#dce6dd]">Progres pelajaran</span>
              <span className="font-bold text-[#f7e49c]">{prog.percent}%</span>
            </div>
            <div className="bg-[#3c5b4b] h-[6px] rounded-[4px] w-full overflow-hidden">
              <div className="bg-[#f7e49c] h-[6px] rounded-[4px] transition-all duration-300" style={{ width: `${prog.percent}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Kartu Navigasi Sekilas */}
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
                    card.alert ? "text-[#8a541e]" : "text-[#214a38]"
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

      {/* TAB 1: MATERI & PELAJARAN (3 TINGKAT: COURSE -> MODULE -> LESSON) */}
      {tab === "materi" &&
        (currentLesson && currentMod ? (
          <div className="flex flex-col xl:flex-row gap-[20px] items-start w-full">
            {/* Silabus 3 Tingkat */}
            <aside className="w-full xl:w-[330px] shrink-0 bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[16px] flex flex-col gap-[12px] xl:order-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#1e2c25]">
                  Silabus ({course.modules.length} Modul · {prog.total} Pelajaran)
                </span>
                <span className="font-bold text-[#214a38]">
                  {prog.done}/{prog.total}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {course.modules.map((mod, mIdx) => {
                  const collapsed = Boolean(collapsedModules[mod.id]);
                  const modDone = mod.lessons.filter((l) => course.completedLessonIds.includes(l.id)).length;
                  return (
                    <div key={mod.id} className="rounded-[12px] border border-[#dfd9c7] bg-[#f5f2e8]/65 overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))
                        }
                        className="w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 hover:bg-[#f3efe2] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-[0.5px] text-[#214a38]">
                              Modul {mIdx + 1}
                            </span>
                            {mod.isLocked && (
                              <span
                                title={mod.lockReasons[0] ?? "Terkunci oleh jadwal/prasyarat"}
                                className="px-1.5 py-0.5 rounded-[5px] bg-[#faecd6] text-[#8a541e] font-bold text-[9px]"
                              >
                                🔒 Terkunci
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-[13px] text-[#1e2c25] leading-[1.3] mt-0.5">{mod.title}</p>
                        </div>
                        <span className="text-[11px] font-bold text-[#56635b] shrink-0 pt-0.5">
                          {modDone}/{mod.lessons.length} {collapsed ? "▸" : "▾"}
                        </span>
                      </button>

                      {!collapsed && (
                        <div className="px-2 pb-2 flex flex-col gap-1.5 border-t border-[#dfd9c7] pt-2 bg-[#fffdf8]">
                          {mod.lessons.length > 0 ? (
                            mod.lessons.map((ls, lIdx) => {
                              const active = ls.id === currentLesson.id;
                              const done = ls.progressStatus === "completed" || course.completedLessonIds.includes(ls.id);
                              const inProgress = !done && ls.progressStatus === "in_progress";
                              const savedSec = videoPosMap[ls.id]?.seconds ?? ls.lastVideoSeconds;
                              const typeMeta = CONTENT_TYPE_META[ls.contentType];
                              return (
                                <button
                                  key={ls.id}
                                  type="button"
                                  onClick={() => onSelectLesson(course.id, ls.id, ls.isLocked)}
                                  className={`w-full text-left p-2.5 rounded-[9px] border transition-colors flex items-start gap-2.5 cursor-pointer ${
                                    active
                                      ? "bg-[#e5efe7] border-[#214a38]/45 text-[#1e2c25]"
                                      : ls.isLocked
                                      ? "bg-[#f5f2e8] border-[#dfd9c7] text-[#56635b] opacity-85 hover:opacity-100"
                                      : "bg-[#fffdf8] border-[#dfd9c7] hover:bg-[#f3efe2] text-[#56635b]"
                                  }`}
                                >
                                  <span
                                    className={`w-[22px] h-[22px] rounded-[6px] shrink-0 flex items-center justify-center text-[11px] font-bold ${
                                      ls.isLocked
                                        ? "bg-[#faecd6] text-[#8a541e]"
                                        : done
                                        ? "bg-[#214a38] text-white"
                                        : inProgress
                                        ? "bg-[#faecd6] text-[#8a541e]"
                                        : active
                                        ? "bg-[#fffdf8] text-[#214a38]"
                                        : "bg-[#f5f2e8] text-[#56635b]"
                                    }`}
                                  >
                                    {ls.isLocked ? "🔒" : done ? "✓" : inProgress ? "◐" : lIdx + 1}
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <p
                                      className={`font-semibold text-[12px] leading-[1.35] ${
                                        active ? "text-[#1c3529]" : "text-[#1e2c25]"
                                      }`}
                                    >
                                      {ls.title}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                      <span className={`px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold ${typeMeta.badgeCls}`}>
                                        {typeMeta.shortLabel}
                                      </span>
                                      <span className="text-[10px] text-[#56635b]">{ls.duration}</span>
                                      {ls.contentType === "video" && savedSec > 0 && !ls.isLocked && (
                                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[#1c3529] text-[#f7e49c] text-[9px] font-bold">
                                          ▶ {formatSecondsMmSs(savedSec)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </button>
                              );
                            })
                          ) : (
                            <p className="text-[11px] text-[#56635b] px-2 py-1.5">Belum ada pelajaran di modul ini.</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Panel Baca Pelajaran */}
            <article className="flex-1 min-w-0 w-full bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] overflow-hidden xl:order-1">
              <div className="px-[20px] py-[18px] md:px-[24px] border-b border-[#dfd9c7] bg-[#f3efe2]">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-[11px] tracking-[0.8px] text-[#214a38] uppercase">
                    MODUL {(currentEntry?.modIdx ?? 0) + 1}: {currentMod.title} · {currentLesson.duration}
                  </p>
                  <span className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${CONTENT_TYPE_META[currentLesson.contentType].badgeCls}`}>
                    {CONTENT_TYPE_META[currentLesson.contentType].label}
                  </span>
                  {!currentLesson.isLocked && (
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${
                        currentLesson.progressStatus === "completed"
                          ? "bg-[#214a38] text-white"
                          : currentLesson.progressStatus === "in_progress"
                          ? "bg-[#faecd6] text-[#8a541e]"
                          : "bg-[#fffdf8] border border-[#dfd9c7] text-[#56635b]"
                      }`}
                    >
                      {currentLesson.progressStatus === "completed"
                        ? "✓ Selesai"
                        : currentLesson.progressStatus === "in_progress"
                        ? "◐ Sedang Dipelajari"
                        : "Belum Dimulai"}
                    </span>
                  )}
                  {!currentLesson.isLocked &&
                    currentLesson.contentType === "video" &&
                    (videoPosMap[currentLesson.id]?.seconds ?? currentLesson.lastVideoSeconds) > 0 && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] text-[10px] font-bold">
                        Lanjut dari{" "}
                        {formatSecondsMmSs(
                          videoPosMap[currentLesson.id]?.seconds ?? currentLesson.lastVideoSeconds
                        )}
                      </span>
                    )}
                </div>
                <h2 className="font-bold text-[20px] md:text-[24px] leading-[1.25] text-[#1e2c25] mt-1.5">
                  {currentLesson.title}
                </h2>
                {currentLesson.summary && (
                  <p className="text-[13px] text-[#56635b] mt-1">{currentLesson.summary}</p>
                )}
              </div>

              {currentLesson.isLocked ? (
                <div className="p-[24px] md:p-[32px] flex flex-col items-start gap-4">
                  <div className="w-full rounded-[14px] border border-[#8a541e]/30 bg-[#faecd6]/60 p-5 flex flex-col gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-[10px] bg-[#1c3529] text-[#f7e49c] flex items-center justify-center text-[16px] shrink-0">
                        🔒
                      </span>
                      <div>
                        <p className="font-bold text-[15px] text-[#1e2c25]">Materi Belum Terbuka (Drip Content)</p>
                        <p className="text-[12px] text-[#56635b]">
                          Pelajaran ini dibuka secara bertahap agar alur belajar tetap terstruktur.
                        </p>
                      </div>
                    </div>

                    <ul className="flex flex-col gap-1.5 pl-1">
                      {currentLesson.lockReasons.map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-[13px] font-medium text-[#8a541e]">
                          <span>•</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>

                    {currentLesson.prerequisiteLessonId && currentLesson.prerequisiteLessonTitle && (
                      <button
                        type="button"
                        onClick={() => onSelectLesson(course.id, currentLesson.prerequisiteLessonId!, false)}
                        className="self-start mt-1 px-4 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] transition-colors cursor-pointer"
                      >
                        Buka Prasyarat: {currentLesson.prerequisiteLessonTitle} →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-[20px] md:p-[24px] flex flex-col gap-5">
                  <LessonContentRenderer
                    lessonId={currentLesson.id}
                    contentType={currentLesson.contentType}
                    contentBody={currentLesson.contentBody}
                    mediaUrl={currentLesson.mediaUrl}
                    title={currentLesson.title}
                    initialVideoSeconds={videoPosMap[currentLesson.id]?.seconds ?? currentLesson.lastVideoSeconds}
                    videoDurationSecs={videoPosMap[currentLesson.id]?.duration ?? currentLesson.videoDurationSecs}
                    syncState={videoSyncState}
                    onVideoProgress={(sec, dur, opts) =>
                      handleVideoProgress(currentLesson.id, sec, dur, opts)
                    }
                  />

                  {currentLesson.points.length > 0 && (
                    <div className="bg-[#f3efe2] border border-[#dfd9c7] rounded-[12px] p-4">
                      <p className="font-bold text-[12px] tracking-[0.6px] uppercase text-[#214a38] mb-2.5">
                        Poin Penting
                      </p>
                      <ul className="flex flex-col gap-2">
                        {currentLesson.points.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-[13px] leading-[1.5] text-[#1e2c25]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#214a38] mt-2 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {currentLesson.tip && (
                    <div className="bg-[#e5efe7]/60 border border-[#214a38]/20 rounded-[12px] p-4 text-[13px] leading-[1.5] text-[#1c3529] font-medium">
                      {currentLesson.tip}
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#dfd9c7] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={() => {
                        const prev = flatEntries[activeIndex - 1];
                        if (prev) onSelectLesson(course.id, prev.lesson.id, prev.lesson.isLocked);
                      }}
                      className="px-4 py-2.5 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-[13px] font-semibold text-[#1e2c25] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      ← Sebelumnya
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleComplete}
                      className={`px-4 py-2.5 rounded-[10px] font-bold text-[13px] transition-colors cursor-pointer ${
                        course.completedLessonIds.includes(currentLesson.id)
                          ? "bg-[#e5efe7] text-[#214a38] border border-[#214a38]/30 hover:bg-[#d5e5d8]"
                          : "bg-[#214a38] text-white hover:bg-[#1c3529]"
                      }`}
                    >
                      {course.completedLessonIds.includes(currentLesson.id)
                        ? "✓ Pelajaran selesai (Batalkan)"
                        : "Tandai pelajaran selesai"}
                    </button>
                    <button
                      type="button"
                      disabled={activeIndex >= flatEntries.length - 1}
                      onClick={() => {
                        const next = flatEntries[activeIndex + 1];
                        if (next) onSelectLesson(course.id, next.lesson.id, next.lesson.isLocked);
                      }}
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
                      value={noteMap[currentLesson.id] ?? ""}
                      onChange={(e) => handleNoteChange(currentLesson.id, e.target.value)}
                      placeholder="Tulis ringkasan atau pertanyaanmu untuk pelajaran ini..."
                      className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] placeholder-[#56635b] focus:outline-none focus:border-[#214a38]"
                    />
                  </div>
                </div>
              )}
            </article>
          </div>
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
            Belum ada modul atau pelajaran di kelas ini. Guru akan menambahkan materi segera.
          </div>
        ))}

      {/* TAB 2: TUGAS KELAS */}
      {tab === "tugas" && (
        <div className="flex flex-col gap-4">
          {activeTask && (
            <section className="bg-[#fffdf8] border border-[#214a38]/40 rounded-[16px] p-[20px] flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#dfd9c7]">
                <div>
                  <p className="font-bold text-[11px] tracking-[0.8px] text-[#214a38] uppercase">
                    {activeTask.courseTitle} · Tenggat {activeTask.dueLabel}
                  </p>
                  <h3 className="font-bold text-[19px] text-[#1e2c25] mt-1">{activeTask.title}</h3>
                  <p className="text-[13px] text-[#56635b] mt-1">{activeTask.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenTaskId(null)}
                  className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] text-[12px] font-bold text-[#56635b] hover:bg-[#f3efe2] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              {activeTask.submission?.score !== null && activeTask.submission && (
                <div className="p-3.5 rounded-[12px] bg-[#e5efe7] border border-[#214a38]/25 text-[13px] text-[#1c3529]">
                  <strong>Nilai: {activeTask.submission.score}/100</strong>
                  {activeTask.submission.feedback && <p className="mt-1">{activeTask.submission.feedback}</p>}
                </div>
              )}
              <textarea
                rows={4}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Tuliskan jawaban atau tautan hasil tugasmu di sini..."
                className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] focus:outline-none focus:border-[#214a38]"
              />
              <button
                type="button"
                disabled={submittingTask}
                onClick={handleSubmitCourseTask}
                className="self-start px-5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] disabled:opacity-50 text-white font-bold text-[13px] cursor-pointer"
              >
                {activeTask.submission ? "Perbarui Jawaban" : "Kirim Tugas"}
              </button>
            </section>
          )}

          {courseTasks.length > 0 ? (
            courseTasks.map((task) => {
              const sub = task.submission;
              const isGraded = Boolean(sub && sub.score !== null);
              return (
                <div
                  key={task.id}
                  className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">
                        {task.type}
                      </span>
                      <span className="text-[11px] font-medium text-[#56635b]">Tenggat {task.dueLabel}</span>
                    </div>
                    <h3 className="font-bold text-[15px] text-[#1e2c25]">{task.title}</h3>
                    <p className="text-[12px] text-[#56635b]">{task.description}</p>
                    <p className={`text-[11px] font-semibold ${isGraded ? "text-[#214a38]" : "text-[#8a541e]"}`}>
                      {isGraded ? `Nilai: ${sub!.score}/100` : sub ? "Terkumpul · Menunggu penilaian guru" : "Belum dikumpulkan"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenTaskId(task.id);
                      setAnswerDraft(sub?.answer ?? "");
                    }}
                    className={`px-4 py-2.5 rounded-[10px] font-bold text-[12px] shrink-0 transition-colors cursor-pointer ${
                      sub
                        ? "bg-[#e5efe7] text-[#214a38] hover:bg-[#d5e5d8]"
                        : "bg-[#214a38] text-white hover:bg-[#1c3529]"
                    }`}
                  >
                    {sub ? "Lihat / Ubah" : "Kerjakan"}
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
            <h3 className="font-bold text-[16px] text-[#1e2c25]">Pengumuman Kelas</h3>
            {courseAnnouncements.length > 0 ? (
              courseAnnouncements.map((a) => (
                <div key={a.id} className="p-3.5 rounded-[10px] bg-[#f3efe2] border border-[#dfd9c7]">
                  <p className="text-[13px] font-medium text-[#1e2c25]">{a.message}</p>
                  <p className="text-[11px] text-[#56635b] mt-1">
                    {a.authorName} · {a.createdAt}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-[13px] text-[#56635b]">Belum ada pengumuman dari pengajar untuk kelas ini.</p>
            )}
          </section>

          <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[20px] flex flex-col gap-2">
            <h3 className="font-bold text-[16px] text-[#1e2c25]">Tentang Kelas</h3>
            <p className="text-[13px] leading-[1.6] text-[#56635b]">{course.description}</p>
            <div className="pt-2 text-[12px] text-[#1e2c25] flex flex-col gap-1">
              <span>
                <strong>Pengajar:</strong> {course.instructor}
              </span>
              <span>
                <strong>Struktur:</strong> {course.modules.length} Modul · {prog.total} Pelajaran
              </span>
              <span>
                <strong>Durasi total:</strong> {course.duration}
              </span>
              <span>
                <strong>Progres selesai:</strong> {prog.done} dari {prog.total} pelajaran ({prog.percent}%)
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
