"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { CONTENT_TYPE_META } from "@/lib/drip";
import { ASSESSMENT_KIND_META } from "@/lib/assessment";
import { formatSecondsMmSs } from "@/lib/format";
import { CourseDiscussionTab } from "@/components/shared/CourseDiscussionTab";
import { LessonContentRenderer } from "@/components/shared/LessonContentRenderer";
import { StudentAssessmentRunner } from "@/components/shared/StudentAssessmentRunner";
import { getCourseProgress } from "./SiswaDasbor";
import type { SiswaBootstrap, SiswaLesson, SiswaModule } from "@/types/lms";

type CourseTab = "materi" | "tugas" | "diskusi" | "info";

interface Props {
  data: SiswaBootstrap;
  activeCourseId: string | null;
  activeLessonId: string | null;
  focusMode: boolean;
  onToggleFocusMode: (next?: boolean) => void;
  onSelectLesson: (courseId: string, lessonId: string, isLocked?: boolean) => void;
  onBack: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

type LessonStatusState = "locked" | "completed" | "in_progress" | "not_started";

function getLessonState(lesson: SiswaLesson, completedIds: string[]): LessonStatusState {
  if (lesson.isLocked) return "locked";
  if (lesson.progressStatus === "completed" || completedIds.includes(lesson.id)) return "completed";
  if (lesson.progressStatus === "in_progress") return "in_progress";
  return "not_started";
}

const LESSON_STATUS_META: Record<
  LessonStatusState,
  { label: string; badgeCls: string }
> = {
  completed: {
    label: "Selesai",
    badgeCls: "bg-[#dcfce7] text-[#14532d] border border-[#15803d]/35",
  },
  in_progress: {
    label: "Sedang Dipelajari",
    badgeCls: "bg-[#fef3c7] text-[#92400e] border border-[#d97706]/40",
  },
  locked: {
    label: "Terkunci",
    badgeCls: "bg-[#f1f5f9] text-[#475569] border border-[#cbd5e1]",
  },
  not_started: {
    label: "Belum Dimulai",
    badgeCls: "bg-[#fffdf8] text-[#56635b] border border-[#dfd9c7]",
  },
};

function LessonStatusIcon({ state, index }: { state: LessonStatusState; index?: number }) {
  if (state === "completed") {
    return (
      <span
        aria-hidden="true"
        className="w-[24px] h-[24px] rounded-[7px] shrink-0 flex items-center justify-center bg-[#15803d] text-white shadow-2xs"
      >
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === "in_progress") {
    return (
      <span
        aria-hidden="true"
        className="w-[24px] h-[24px] rounded-[7px] shrink-0 flex items-center justify-center bg-[#d97706] text-white shadow-2xs"
      >
        <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor">
          <path d="M4.5 3.2C4.5 2.75 5 2.48 5.38 2.72L13 7.52C13.36 7.75 13.36 8.25 13 8.48L5.38 13.28C5 13.52 4.5 13.25 4.5 12.8V3.2Z" />
        </svg>
      </span>
    );
  }
  if (state === "locked") {
    return (
      <span
        aria-hidden="true"
        className="w-[24px] h-[24px] rounded-[7px] shrink-0 flex items-center justify-center bg-[#475569] text-white"
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <rect x="3.5" y="7" width="9" height="6.5" rx="1.6" stroke="currentColor" strokeWidth="1.7" />
          <path d="M5.5 7V5.2C5.5 3.82 6.62 2.7 8 2.7C9.38 2.7 10.5 3.82 10.5 5.2V7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="w-[24px] h-[24px] rounded-[7px] shrink-0 flex items-center justify-center bg-[#fffdf8] border-2 border-[#214a38]/40 text-[#214a38] text-[11px] font-bold"
    >
      {typeof index === "number" ? index + 1 : "•"}
    </span>
  );
}

function SidebarToggleIcon({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" className="w-[16px] h-[16px] shrink-0" aria-hidden="true">
      <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.65" />
      <path d="M12.5 3.5V16.5" stroke="currentColor" strokeWidth="1.65" />
      {open ? (
        <path d="M7.5 8L9.5 10L7.5 12" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M9.5 8L7.5 10L9.5 12" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function FocusModeIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" className="w-[16px] h-[16px] shrink-0" aria-hidden="true">
      {active ? (
        <path
          d="M7.5 3.333V6.667H4.167M12.5 3.333V6.667H15.833M7.5 16.667V13.333H4.167M12.5 16.667V13.333H15.833"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M3.333 7.5V4.167H6.667M16.667 7.5V4.167H13.333M3.333 12.5V15.833H6.667M16.667 12.5V15.833H13.333"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function SiswaMateri({
  data,
  activeCourseId,
  activeLessonId,
  focusMode,
  onToggleFocusMode,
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
  const prevEntry = activeIndex > 0 ? flatEntries[activeIndex - 1] : null;
  const nextEntry = activeIndex < flatEntries.length - 1 ? flatEntries[activeIndex + 1] : null;

  const [tab, setTab] = useState<CourseTab>("materi");
  const [syllabusOpen, setSyllabusOpen] = useState(true);
  const [mobileSyllabusOpen, setMobileSyllabusOpen] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(true);
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>(data.notes);
  const [videoPosMap, setVideoPosMap] = useState<Record<string, { seconds: number; duration: number | null }>>({});
  const [videoSyncState, setVideoSyncState] = useState<"idle" | "saving" | "saved">("idle");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const activeLessonIdRef = useRef<string | null>(currentLesson?.id ?? null);
  const lastSyncedActiveKeyRef = useRef<string | null>(null);

  const [openTaskId, setOpenTaskId] = useState<string | null>(null);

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

    if (!course || !currentLesson || currentLesson.isLocked) return;

    const syncKey = `${course.id}:${currentLesson.id}`;
    if (lastSyncedActiveKeyRef.current === syncKey) return;
    lastSyncedActiveKeyRef.current = syncKey;

    const needsRefresh = currentLesson.progressStatus === "not_started";
    apiFetch(`/api/student/lessons/${encodeURIComponent(currentLesson.id)}/active`, {
      method: "POST",
    })
      .then(() => {
        if (needsRefresh) onRefresh();
      })
      .catch(() => {});
  }, [course?.id, currentLesson?.id, currentLesson?.isLocked, currentLesson?.progressStatus, onRefresh]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Escape") {
        if (mobileSyllabusOpen) {
          setMobileSyllabusOpen(false);
        } else if (focusMode) {
          onToggleFocusMode(false);
          setSyllabusOpen(true);
          setNotesExpanded(true);
        }
        return;
      }

      if (tab !== "materi" || e.metaKey || e.ctrlKey) return;

      if (e.altKey) {
        if (e.key === "ArrowLeft" && course && prevEntry) {
          e.preventDefault();
          onSelectLesson(course.id, prevEntry.lesson.id, prevEntry.lesson.isLocked);
        } else if (e.key === "ArrowRight" && course && nextEntry) {
          e.preventDefault();
          onSelectLesson(course.id, nextEntry.lesson.id, nextEntry.lesson.isLocked);
        }
        return;
      }

      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        if (focusMode) {
          onToggleFocusMode(false);
          setSyllabusOpen(true);
          setNotesExpanded(true);
        } else {
          setTab("materi");
          setSyllabusOpen(false);
          setMobileSyllabusOpen(false);
          setNotesExpanded(false);
          onToggleFocusMode(true);
        }
      } else if (e.key === "[") {
        e.preventDefault();
        setSyllabusOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [course, focusMode, mobileSyllabusOpen, nextEntry, onSelectLesson, onToggleFocusMode, prevEntry, tab]);

  if (!course) {
    return <div className="p-8 text-center text-[#56635b]">Belum ada kelas tersedia.</div>;
  }

  const prog = getCourseProgress(course);
  const courseTasks = data.assignments.filter((a) => a.courseId === course.id);
  const pendingTasksCount = courseTasks.filter((a) => !a.submission).length;
  const courseDiscussions = data.discussions.filter((d) => d.courseId === course.id);
  const courseAnnouncements = data.announcements.filter((a) => a.courseId === course.id);
  const activeTask = courseTasks.find((a) => a.id === openTaskId) ?? null;
  const currentLessonState: LessonStatusState = currentLesson
    ? getLessonState(currentLesson, course.completedLessonIds)
    : "not_started";
  const isCurrentCompleted = currentLessonState === "completed";

  function handleEnterFocusMode() {
    setTab("materi");
    setSyllabusOpen(false);
    setMobileSyllabusOpen(false);
    setNotesExpanded(false);
    onToggleFocusMode(true);
  }

  function handleExitFocusMode() {
    onToggleFocusMode(false);
    setMobileSyllabusOpen(false);
    setSyllabusOpen(true);
    setNotesExpanded(true);
  }

  function renderSyllabusContent(isDrawer = false) {
    if (!currentLesson) return null;
    return (
      <>
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#dfd9c7]">
          <div className="min-w-0">
            <p className="font-bold text-[12px] text-[#1e2c25] truncate">
              Silabus ({course.modules.length} Modul · {prog.total} Pelajaran)
            </p>
            <p className="text-[11px] font-semibold text-[#214a38]">
              {prog.done}/{prog.total} selesai ({prog.percent}%)
            </p>
          </div>
          <button
            type="button"
            onClick={() => (isDrawer ? setMobileSyllabusOpen(false) : setSyllabusOpen(false))}
            title="Sembunyikan daftar kurikulum ([)"
            className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] bg-[#f3efe2] hover:bg-[#e6e1d3] text-[#1e2c25] font-bold text-[11px] shrink-0 cursor-pointer"
          >
            {isDrawer ? "Tutup ✕" : "Sembunyikan"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-2 border-b border-[#dfd9c7] text-[10px] font-bold">
          <span className="inline-flex items-center gap-1 text-[#14532d]">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#15803d] inline-block" />
            Selesai
          </span>
          <span className="inline-flex items-center gap-1 text-[#92400e]">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#d97706] inline-block" />
            Sedang Dipelajari
          </span>
          <span className="inline-flex items-center gap-1 text-[#475569]">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#475569] inline-block" />
            Terkunci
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
                          className="px-1.5 py-0.5 rounded-[5px] bg-[#f1f5f9] border border-[#cbd5e1] text-[#475569] font-bold text-[9px]"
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
                        const lsState = getLessonState(ls, course.completedLessonIds);
                        const savedSec = videoPosMap[ls.id]?.seconds ?? ls.lastVideoSeconds;
                        const typeMeta = CONTENT_TYPE_META[ls.contentType];
                        return (
                          <button
                            key={ls.id}
                            type="button"
                            onClick={() => {
                              onSelectLesson(course.id, ls.id, ls.isLocked);
                              if (isDrawer) setMobileSyllabusOpen(false);
                            }}
                            className={`w-full text-left p-2.5 rounded-[9px] border transition-colors flex items-start gap-2.5 cursor-pointer ${
                              active
                                ? "bg-[#e5efe7] border-[#214a38]/55 border-l-4 border-l-[#214a38] text-[#1e2c25]"
                                : ls.isLocked
                                ? "bg-[#f8fafc] border-[#cbd5e1] text-[#475569] hover:bg-[#f1f5f9]"
                                : "bg-[#fffdf8] border-[#dfd9c7] hover:bg-[#f3efe2] text-[#56635b]"
                            }`}
                          >
                            <LessonStatusIcon state={lsState} index={lIdx} />
                            <div className="flex-1 min-w-0">
                              <p
                                className={`font-semibold text-[12px] leading-[1.35] ${
                                  active ? "text-[#1c3529]" : ls.isLocked ? "text-[#475569]" : "text-[#1e2c25]"
                                }`}
                              >
                                {ls.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className={`px-1.5 py-0.5 rounded-[5px] text-[9px] font-bold ${typeMeta.badgeCls}`}>
                                  {typeMeta.shortLabel}
                                </span>
                                <span className="text-[10px] text-[#56635b]">{ls.duration}</span>
                                {active && (
                                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[#214a38] text-white text-[9px] font-bold">
                                    Sedang dibuka
                                  </span>
                                )}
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
      </>
    );
  }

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

  const isFocusReading = focusMode && tab === "materi";
  const readerMaxWidthCls = !syllabusOpen
    ? currentLesson?.contentType === "markdown"
      ? "max-w-[840px] mx-auto"
      : "max-w-[1120px] mx-auto"
    : "";

  return (
    <div
      className={
        isFocusReading
          ? "min-h-screen bg-[#f5f2e8] flex flex-col w-full"
          : "flex flex-col gap-[18px] px-[16px] py-[20px] md:px-[28px] md:pt-[24px] md:pb-[32px] lg:px-[36px] w-full fade-in"
      }
    >
      {/* Minimalist Focus Topbar + Full-Width Top Progress Bar */}
      {isFocusReading && (
        <header className="sticky top-0 z-30 bg-[#1c3529] text-[#f4f2e8] border-b border-[#a37e50]/40 w-full flex flex-col">
          <div className="px-4 md:px-6 h-[56px] flex items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleExitFocusMode}
                title="Keluar Mode Fokus (Esc)"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#f4f2e8]/25 bg-white/10 hover:bg-white/20 text-[#f4f2e8] font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
              >
                <span>←</span>
                <span>Keluar Fokus</span>
              </button>
              <span className="font-bold text-[13px] text-[#f7e49c] truncate hidden sm:inline">
                {course.title}
              </span>
              <span className="px-2 py-0.5 rounded-[6px] bg-white/12 text-[#f7e49c] text-[11px] font-bold shrink-0">
                {prog.done}/{prog.total} ({prog.percent}%)
              </span>
            </div>

            {currentLesson && (
              <p className="hidden lg:block text-[12px] font-medium text-[#dce6dd] truncate max-w-[36%]">
                Pelajaran {activeIndex + 1}/{flatEntries.length} ·{" "}
                <strong className="text-white">{currentLesson.title}</strong>
              </p>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSyllabusOpen((v) => !v)}
                aria-expanded={syllabusOpen}
                title="Tampilkan / Sembunyikan Silabus ([)"
                className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] font-bold text-[12px] transition-colors cursor-pointer ${
                  syllabusOpen
                    ? "bg-[#f7e49c] text-[#1c3529]"
                    : "border border-[#f7e49c]/45 bg-[#f7e49c]/12 text-[#f7e49c] hover:bg-[#f7e49c]/22"
                }`}
              >
                <SidebarToggleIcon open={syllabusOpen} />
                <span>{syllabusOpen ? "Tutup Silabus" : "Silabus"}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileSyllabusOpen((v) => !v)}
                aria-expanded={mobileSyllabusOpen}
                className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#f7e49c]/45 bg-[#f7e49c]/12 text-[#f7e49c] hover:bg-[#f7e49c]/22 font-bold text-[12px] transition-colors cursor-pointer"
              >
                <SidebarToggleIcon open={mobileSyllabusOpen} />
                <span>Silabus</span>
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-label="Progres belajar kelas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={prog.percent}
            className="w-full h-[4px] bg-[#3c5b4b] overflow-hidden"
          >
            <div
              className="h-full bg-[#f7e49c] transition-all duration-300"
              style={{ width: `${prog.percent}%` }}
            />
          </div>
        </header>
      )}

      {/* Normal Mode Chrome (Hidden in Focus Mode) */}
      {!isFocusReading && (
        <>
          {/* Breadcrumb Kembali + Tombol Mode Fokus */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-[13px] font-bold text-[#214a38] hover:underline self-start cursor-pointer"
            >
              ← Kembali ke daftar Kelas saya
            </button>
            {currentLesson && (
              <button
                type="button"
                onClick={handleEnterFocusMode}
                title="Buka Mode Fokus Bebas Distraksi (F)"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#1c3529] hover:bg-[#214a38] text-[#f7e49c] font-bold text-[12px] transition-colors cursor-pointer"
              >
                <FocusModeIcon active={false} />
                <span>Mode Fokus</span>
              </button>
            )}
          </div>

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
        </>
      )}

      {/* TAB 1: MATERI & PELAJARAN (SINGLE TREE PRESERVING MEDIA PLAYER MOUNT) */}
      {tab === "materi" &&
        (currentLesson && currentMod ? (
          <div className={isFocusReading ? "flex-1 w-full flex flex-col justify-between" : "w-full flex flex-col gap-4"}>
            {/* Normal Mode: Sticky Top Progress Bar & Orientation ("Sedang di mana & Selanjutnya apa") */}
            {!isFocusReading && (
              <section
                aria-label="Indikator lokasi belajar dan progres"
                className="sticky top-[58px] lg:top-[73px] z-10 bg-[#fffdf8]/95 backdrop-blur-sm border border-[#dfd9c7] rounded-[14px] shadow-xs overflow-hidden"
              >
                <div className="px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] text-[10px] font-bold shrink-0">
                      Pelajaran {activeIndex + 1}/{flatEntries.length}
                    </span>
                    <p className="text-[12px] text-[#56635b] truncate">
                      <span className="font-semibold text-[#214a38]">
                        Modul {(currentEntry?.modIdx ?? 0) + 1}: {currentMod.title}
                      </span>{" "}
                      › <strong className="text-[#1e2c25]">{currentLesson.title}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-[11px]">
                    {nextEntry ? (
                      <button
                        type="button"
                        onClick={() => onSelectLesson(course.id, nextEntry.lesson.id, nextEntry.lesson.isLocked)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#f3efe2] hover:bg-[#e6e1d3] border border-[#dfd9c7] text-[#1e2c25] font-semibold max-w-[260px] cursor-pointer"
                      >
                        <span className="text-[#56635b] shrink-0">Selanjutnya:</span>
                        <span className="truncate font-bold">
                          {nextEntry.lesson.isLocked ? "🔒 " : ""}
                          {nextEntry.lesson.title}
                        </span>
                      </button>
                    ) : courseTasks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setTab("tugas")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#faecd6] hover:bg-[#f3dfb9] text-[#8a541e] font-bold cursor-pointer"
                      >
                        Pelajaran terakhir · Lanjut ke Tugas →
                      </button>
                    ) : (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#dcfce7] text-[#14532d] font-bold">
                        ✓ Pelajaran terakhir
                      </span>
                    )}
                    <span className="font-bold text-[#15803d]">
                      {prog.done}/{prog.total} selesai ({prog.percent}%)
                    </span>
                  </div>
                </div>

                <div
                  role="progressbar"
                  aria-label="Progres belajar kelas"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={prog.percent}
                  className="w-full h-[6px] bg-[#e6e1d3] overflow-hidden"
                >
                  <div
                    className="h-full bg-[#15803d] transition-all duration-300"
                    style={{ width: `${prog.percent}%` }}
                  />
                </div>
              </section>
            )}

            <div className={isFocusReading ? "flex-1 w-full px-4 py-5 md:px-8 md:py-6" : "w-full"}>
              <div className="flex flex-col xl:flex-row gap-[20px] items-start w-full">
                {/* Desktop Collapsible Curriculum Sidebar */}
                {syllabusOpen && (
                  <aside
                    aria-label="Daftar kurikulum"
                    className={`hidden xl:flex flex-col gap-[12px] w-[320px] shrink-0 bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[16px] xl:order-2 custom-scrollbar overflow-y-auto ${
                      isFocusReading ? "sticky top-[78px] max-h-[calc(100vh-160px)]" : "sticky top-[138px] max-h-[calc(100vh-220px)]"
                    }`}
                  >
                    {renderSyllabusContent(false)}
                  </aside>
                )}

                {/* Panel Baca Pelajaran */}
                <article
                  className={`flex-1 min-w-0 w-full bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] overflow-hidden xl:order-1 transition-all ${readerMaxWidthCls}`}
                >
                  <div className="px-[20px] py-[18px] md:px-[24px] border-b border-[#dfd9c7] bg-[#f3efe2] flex flex-col gap-2">
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <p className="font-bold text-[11px] tracking-[0.8px] text-[#214a38] uppercase">
                          MODUL {(currentEntry?.modIdx ?? 0) + 1}: {currentMod.title} · {currentLesson.duration}
                        </p>
                        <span className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${CONTENT_TYPE_META[currentLesson.contentType].badgeCls}`}>
                          {CONTENT_TYPE_META[currentLesson.contentType].label}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${LESSON_STATUS_META[currentLessonState].badgeCls}`}>
                          <span>
                            {currentLessonState === "completed"
                              ? "✓"
                              : currentLessonState === "in_progress"
                              ? "▶"
                              : currentLessonState === "locked"
                              ? "🔒"
                              : "•"}
                          </span>
                          <span>{LESSON_STATUS_META[currentLessonState].label}</span>
                        </span>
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

                      {/* Reader Controls: Collapsible Syllabus & Focus Mode */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSyllabusOpen((v) => !v)}
                          aria-expanded={syllabusOpen}
                          title="Tampilkan / Sembunyikan Silabus ([)"
                          className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] hover:border-[#214a38]/40 text-[#1e2c25] font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <SidebarToggleIcon open={syllabusOpen} />
                          <span>{syllabusOpen ? "Sembunyikan Silabus" : "Tampilkan Silabus"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMobileSyllabusOpen((v) => !v)}
                          aria-expanded={mobileSyllabusOpen}
                          className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#e5efe7] text-[#1e2c25] font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          <SidebarToggleIcon open={mobileSyllabusOpen} />
                          <span>{mobileSyllabusOpen ? "Tutup Silabus" : `Silabus (${prog.done}/${prog.total})`}</span>
                        </button>
                        {!isFocusReading && (
                          <button
                            type="button"
                            onClick={handleEnterFocusMode}
                            title="Mode Fokus Bebas Distraksi (F)"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#1c3529] hover:bg-[#214a38] text-[#f7e49c] font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            <FocusModeIcon active={false} />
                            <span>Mode Fokus</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <h2 className="font-bold text-[20px] md:text-[24px] leading-[1.25] text-[#1e2c25]">
                      {currentLesson.title}
                    </h2>
                    {currentLesson.summary && (
                      <p className="text-[13px] text-[#56635b]">{currentLesson.summary}</p>
                    )}
                  </div>

                  {currentLesson.isLocked ? (
                    <div className="p-[24px] md:p-[32px] flex flex-col items-start gap-4">
                      <div className="w-full rounded-[14px] border border-[#cbd5e1] bg-[#f1f5f9] p-5 flex flex-col gap-3">
                        <div className="flex items-center gap-2.5">
                          <LessonStatusIcon state="locked" />
                          <div>
                            <p className="font-bold text-[15px] text-[#1e2c25]">Materi Belum Terbuka (Drip Content)</p>
                            <p className="text-[12px] text-[#475569]">
                              Pelajaran ini dibuka secara bertahap agar alur belajar tetap terstruktur.
                            </p>
                          </div>
                        </div>

                        <ul className="flex flex-col gap-1.5 pl-1">
                          {currentLesson.lockReasons.map((reason, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-[13px] font-medium text-[#334155]">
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

                      {/* Collapsible Catatan Pribadi */}
                      <div className="pt-4 border-t border-[#dfd9c7] flex flex-col gap-2">
                        {isFocusReading && !notesExpanded ? (
                          <button
                            type="button"
                            onClick={() => setNotesExpanded(true)}
                            className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] hover:bg-[#e6e1d3] flex items-center justify-between text-[12px] font-bold text-[#1e2c25] cursor-pointer"
                          >
                            <span>📝 Catatan Pribadi (tersimpan otomatis)</span>
                            <span className="text-[#214a38]">Tampilkan ▾</span>
                          </button>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <label htmlFor="lesson-note-input" className="font-bold text-[13px] text-[#1e2c25]">
                                Catatan Pribadi
                              </label>
                              <div className="flex items-center gap-3">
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
                                {isFocusReading && (
                                  <button
                                    type="button"
                                    onClick={() => setNotesExpanded(false)}
                                    className="text-[11px] font-bold text-[#56635b] hover:text-[#1e2c25] cursor-pointer"
                                  >
                                    Sembunyikan ▴
                                  </button>
                                )}
                              </div>
                            </div>
                            <textarea
                              id="lesson-note-input"
                              rows={3}
                              value={noteMap[currentLesson.id] ?? ""}
                              onChange={(e) => handleNoteChange(currentLesson.id, e.target.value)}
                              placeholder="Tulis ringkasan atau pertanyaanmu untuk pelajaran ini..."
                              className="w-full rounded-[10px] border border-[#dfd9c7] bg-[#f3efe2] p-3 text-[13px] text-[#1e2c25] placeholder-[#56635b] focus:outline-none focus:border-[#214a38]"
                            />
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              </div>
            </div>

            {/* Always-Reachable Sticky Bottom Action Bar (Previous / Mark Complete / Next) */}
            <nav
              aria-label="Navigasi pelajaran"
              className={`sticky z-20 bg-[#fffdf8]/95 backdrop-blur-sm border-[#dfd9c7] shadow-[0_-4px_16px_rgba(28,53,41,0.08)] ${
                isFocusReading
                  ? "bottom-0 border-t px-4 py-2.5 md:px-8"
                  : "bottom-[64px] md:bottom-0 border rounded-[14px] px-3 py-2.5 md:px-4"
              }`}
            >
              <div className="flex items-center justify-between gap-2 max-w-[1280px] mx-auto">
                <button
                  type="button"
                  disabled={!prevEntry}
                  onClick={() => {
                    if (prevEntry) onSelectLesson(course.id, prevEntry.lesson.id, prevEntry.lesson.isLocked);
                  }}
                  title="Pelajaran sebelumnya (Alt + ←)"
                  className="px-3 py-2 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-left disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer min-w-0 max-w-[32%]"
                >
                  <span className="block text-[12px] font-bold text-[#1e2c25] whitespace-nowrap">
                    ← Sebelumnya
                  </span>
                  {prevEntry && (
                    <span className="hidden md:block text-[10px] text-[#56635b] truncate">
                      {prevEntry.lesson.title}
                    </span>
                  )}
                </button>

                {!currentLesson.isLocked ? (
                  <button
                    type="button"
                    onClick={handleToggleComplete}
                    className={`px-4 py-2.5 rounded-[10px] font-bold text-[12px] md:text-[13px] inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                      isCurrentCompleted
                        ? "bg-[#dcfce7] hover:bg-[#bbf7d0] text-[#14532d] border border-[#15803d]/40"
                        : "bg-[#15803d] hover:bg-[#166534] text-white shadow-xs"
                    }`}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>
                      {isCurrentCompleted ? "Selesai (Batalkan)" : "Tandai Selesai"}
                    </span>
                  </button>
                ) : currentLesson.prerequisiteLessonId ? (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(course.id, currentLesson.prerequisiteLessonId!, false)}
                    className="px-3.5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
                  >
                    Buka Prasyarat →
                  </button>
                ) : (
                  <span className="px-3 py-2 rounded-[10px] bg-[#f1f5f9] border border-[#cbd5e1] text-[#475569] font-bold text-[11px] shrink-0">
                    🔒 Materi Terkunci
                  </span>
                )}

                {nextEntry ? (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(course.id, nextEntry.lesson.id, nextEntry.lesson.isLocked)}
                    title="Pelajaran selanjutnya (Alt + →)"
                    className="px-3 py-2 rounded-[10px] border border-[#dfd9c7] bg-[#fffdf8] hover:bg-[#f3efe2] text-right transition-colors cursor-pointer min-w-0 max-w-[32%]"
                  >
                    <span className="block text-[12px] font-bold text-[#1e2c25] whitespace-nowrap">
                      {nextEntry.lesson.isLocked ? "🔒 " : ""}Selanjutnya →
                    </span>
                    <span className="hidden md:block text-[10px] text-[#56635b] truncate">
                      {nextEntry.lesson.title}
                    </span>
                  </button>
                ) : courseTasks.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (focusMode) handleExitFocusMode();
                      setTab("tugas");
                    }}
                    className="px-3.5 py-2 rounded-[10px] bg-[#1c3529] hover:bg-[#214a38] text-[#f7e49c] font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
                  >
                    Lanjut ke Tugas →
                  </button>
                ) : (
                  <span className="px-3 py-2 rounded-[10px] border border-[#dfd9c7] bg-[#f5f2e8] text-[#56635b] font-bold text-[12px] opacity-60 shrink-0">
                    ✓ Akhir Materi
                  </span>
                )}
              </div>
            </nav>

            {/* Mobile/Tablet Collapsible Curriculum Slide-over Drawer */}
            {mobileSyllabusOpen && (
              <div
                className="xl:hidden fixed inset-0 z-40 bg-black/45 flex justify-end fade-in"
                onClick={() => setMobileSyllabusOpen(false)}
              >
                <aside
                  aria-label="Daftar kurikulum mobile"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[360px] h-full bg-[#fffdf8] border-l border-[#dfd9c7] p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar shadow-2xl"
                >
                  {renderSyllabusContent(true)}
                </aside>
              </div>
            )}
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
            <StudentAssessmentRunner
              task={activeTask}
              onClose={() => setOpenTaskId(null)}
              onRefresh={onRefresh}
              onToast={onToast}
            />
          )}

          {courseTasks.length > 0 ? (
            courseTasks.map((task) => {
              const sub = task.submission;
              const isGraded = Boolean(sub && sub.score !== null);
              const kindMeta = ASSESSMENT_KIND_META[task.assessmentKind];
              const isPassed = sub?.isPassed === true;
              return (
                <div
                  key={task.id}
                  className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[16px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-[6px] font-bold text-[10px] ${kindMeta.badgeCls}`}>
                        {kindMeta.shortLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-[6px] bg-[#f3efe2] border border-[#dfd9c7] text-[#56635b] font-bold text-[10px]">
                        KKM {task.passingGrade}
                      </span>
                      {task.assessmentKind === "quiz_mc" && task.questions.length > 0 && (
                        <span className="text-[11px] font-semibold text-[#56635b]">
                          {task.questions.length} soal
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-[#56635b]">Tenggat {task.dueLabel}</span>
                    </div>
                    <h3 className="font-bold text-[15px] text-[#1e2c25]">{task.title}</h3>
                    <p className="text-[12px] text-[#56635b]">{task.description}</p>
                    <p
                      className={`text-[11px] font-semibold ${
                        isGraded
                          ? isPassed
                            ? "text-[#214a38]"
                            : "text-[#8b2f24]"
                          : "text-[#8a541e]"
                      }`}
                    >
                      {isGraded
                        ? `Nilai: ${sub!.score}/100 · ${isPassed ? "✓ Lulus" : "Belum Lulus"}`
                        : sub
                        ? sub.hasFile && sub.fileName
                          ? `File terkumpul (${sub.fileName}) · Menunggu penilaian guru`
                          : "Terkumpul · Menunggu penilaian guru"
                        : "Belum dikumpulkan"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenTaskId(task.id)}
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
