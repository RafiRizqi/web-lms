"use client";

import { formatSecondsMmSs, getToneClasses } from "@/lib/format";
import {
  DashboardIcon,
  DashboardSectionHeader,
  DashboardStatCard,
} from "@/components/shared/DashboardUI";
import type { ActiveView, SiswaBootstrap, SiswaCourse, SiswaLesson } from "@/types/lms";

export function getCourseProgress(course: SiswaCourse | null) {
  if (!course) return { done: 0, total: 0, percent: 0, isCompleted: false };
  const allLessons = course.modules.flatMap((m) => m.lessons);
  const total = allLessons.length;
  const done = course.completedLessonIds.filter((id) => allLessons.some((l) => l.id === id)).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, percent, isCompleted: total > 0 && done === total };
}

interface Props {
  data: SiswaBootstrap;
  activeCourseId: string | null;
  onOpenCourse: (courseId: string) => void;
  onOpenKelasTab: (tab: "aktif" | "selesai") => void;
  onNavigate: (view: ActiveView) => void;
}

export function SiswaDasbor({ data, activeCourseId, onOpenCourse, onOpenKelasTab, onNavigate }: Props) {
  const heroCourse = data.courses.find((c) => c.id === activeCourseId) ?? data.courses[0] ?? null;
  const heroProg = getCourseProgress(heroCourse);

  let activeLesson: SiswaLesson | null = null;
  if (heroCourse && heroCourse.modules.length > 0) {
    const flat = heroCourse.modules.flatMap((m) => m.lessons);
    activeLesson =
      flat.find((l) => l.id === heroCourse.lastLessonId) ??
      flat.find((l) => !l.isLocked) ??
      flat[0] ??
      null;
  }

  const hasVideoResume = Boolean(
    activeLesson &&
      activeLesson.contentType === "video" &&
      activeLesson.lastVideoSeconds > 0 &&
      activeLesson.progressStatus !== "completed"
  );
  const ctaLabel =
    hasVideoResume && activeLesson
      ? `Lanjutkan (${formatSecondsMmSs(activeLesson.lastVideoSeconds)})`
      : heroProg.done > 0 || (heroCourse && heroCourse.inProgressLessonIds.length > 0)
      ? "Lanjutkan"
      : "Mulai";

  let activeCourses = 0;
  let completedCourses = 0;
  data.courses.forEach((c) => {
    if (getCourseProgress(c).isCompleted) completedCourses += 1;
    else activeCourses += 1;
  });
  const upcomingTasks = data.assignments.filter((a) => !a.submission).length;

  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col gap-1 leading-[1.25] w-full">
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">{data.dateLabel}</p>
        <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.2] text-[#1e2c25]">
          Halo, {data.user.name}!
        </h1>
      </div>

      {heroCourse && (
        <section className="chalk-banner rounded-[18px] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            <div className="inline-flex items-center gap-2">
              <span className="w-7 h-7 rounded-[8px] bg-[#f7e49c]/18 border border-[#f7e49c]/35 text-[#f7e49c] flex items-center justify-center shrink-0">
                <DashboardIcon name="play" className="w-[15px] h-[15px]" />
              </span>
              <span className="font-bold text-[11px] tracking-[1.1px] text-[#f7e49c] uppercase">
                Lanjut Belajar
              </span>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <h2 className="font-bold text-[21px] md:text-[26px] leading-[1.25] text-white truncate">
                {heroCourse.title}
              </h2>
              {activeLesson && (
                <p className="font-medium text-[13px] text-[#dce6dd] truncate">
                  {activeLesson.title}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 w-full max-w-[400px]">
              <div className="flex-1 bg-[#3c5b4b] h-[6px] rounded-full overflow-hidden">
                <div
                  className="bg-[#f7e49c] h-[6px] rounded-full transition-all duration-300"
                  style={{ width: `${heroProg.percent}%` }}
                />
              </div>
              <span className="font-bold text-[12px] text-[#f7e49c] shrink-0 tabular-nums">
                {heroProg.done}/{heroProg.total} · {heroProg.percent}%
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenCourse(heroCourse.id)}
            className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] px-4 py-2.5 rounded-[10px] inline-flex items-center justify-center gap-2 transition-colors shrink-0 self-start md:self-center cursor-pointer"
          >
            <span>{ctaLabel}</span>
            <DashboardIcon name="arrowRight" className="w-[16px] h-[16px]" />
          </button>
        </section>
      )}

      <section className="grid grid-cols-3 gap-2.5 md:gap-3.5 w-full">
        <DashboardStatCard
          icon="book"
          iconBg="#e5efe7"
          iconColor="#214a38"
          value={activeCourses}
          label="Kelas Aktif"
          onClick={() => onOpenKelasTab("aktif")}
        />
        <DashboardStatCard
          icon="check"
          iconBg="#eaf0dc"
          iconColor="#214a38"
          value={completedCourses}
          label="Selesai"
          onClick={() => onOpenKelasTab("selesai")}
        />
        <DashboardStatCard
          icon="task"
          iconBg="#faecd6"
          iconColor="#8a541e"
          value={upcomingTasks}
          label="Tugas"
          onClick={() => onNavigate("tugas")}
        />
      </section>

      {data.announcements.length > 0 && (
        <section className="flex flex-col gap-3 w-full">
          <DashboardSectionHeader
            icon="megaphone"
            title="Pengumuman"
            count={data.announcements.length}
          />
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden">
            {data.announcements.slice(0, 2).map((a) => (
              <div key={a.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <p className="text-[13px] font-semibold text-[#1e2c25] truncate">{a.message}</p>
                <span className="text-[11px] font-medium text-[#56635b] shrink-0">
                  {a.courseTitle} · {a.createdAt}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start w-full">
        <div className="min-w-0 flex flex-col gap-3">
          <DashboardSectionHeader
            icon="book"
            title="Kelas Saya"
            count={data.courses.length}
            actionLabel="Semua"
            onAction={() => onNavigate("kelas")}
          />
          {data.courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full">
              {data.courses.map((c) => {
                const prog = getCourseProgress(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenCourse(c.id)}
                    className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38]/50 rounded-[14px] p-4 flex flex-col gap-3 text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-start justify-between gap-2.5 w-full">
                      <div
                        className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: c.coverBg }}
                      >
                        <img src={c.icon} width={20} height={20} loading="lazy" decoding="async" className="svg-exact w-[20px] h-[20px]" alt="" />
                      </div>
                      <span
                        className="font-bold text-[10px] tracking-[0.7px] uppercase px-2 py-0.5 rounded-[6px] bg-[#f3efe2]"
                        style={{ color: c.catColor }}
                      >
                        {c.category}
                      </span>
                    </div>
                    <p className="font-bold text-[14px] leading-[1.3] text-[#1e2c25] line-clamp-2 flex-1">
                      {c.title}
                    </p>
                    <div className="flex flex-col gap-1.5 w-full mt-auto">
                      <div className="flex items-center justify-between text-[11px] leading-[1.2]">
                        <span className="font-medium text-[#56635b] tabular-nums">
                          {prog.done}/{prog.total} materi
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#214a38] tabular-nums">
                          <span>{prog.percent}%</span>
                          <DashboardIcon
                            name="chevronRight"
                            className="w-[14px] h-[14px] text-[#56635b]/60 group-hover:text-[#214a38] group-hover:translate-x-0.5 transition-all"
                          />
                        </span>
                      </div>
                      <div className="bg-[#e6e1d3] h-[5px] rounded-full w-full overflow-hidden">
                        <div
                          className="bg-[#214a38] h-[5px] rounded-full transition-all duration-300"
                          style={{ width: `${prog.percent}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-5 text-[13px] text-[#56635b]">
              Belum ada kelas.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 w-full">
          <DashboardSectionHeader
            icon="calendar"
            title="Agenda"
            actionLabel="Jadwal"
            onAction={() => onNavigate("jadwal")}
          />
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
            {data.schedules.length > 0 ? (
              data.schedules.slice(0, 4).map((item) => {
                const toneCls = getToneClasses(item.tone);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate("jadwal")}
                    className="flex items-center gap-2.5 px-3.5 py-3 w-full text-left hover:bg-[#f3efe2]/70 transition-colors cursor-pointer"
                  >
                    <div
                      className={`${toneCls} w-[38px] shrink-0 rounded-[8px] py-1.5 flex flex-col items-center font-bold leading-[1.15]`}
                    >
                      <span className="text-[14px] tabular-nums">{item.day}</span>
                      <span className="text-[8px] uppercase">{item.month}</span>
                    </div>
                    <div className="flex-1 min-w-0 leading-[1.25]">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">{item.title}</p>
                      <p className="font-medium text-[11px] text-[#56635b] truncate mt-0.5">{item.timeLabel}</p>
                    </div>
                    <span className={`${toneCls} px-2 py-0.5 rounded-[6px] font-semibold text-[10px] shrink-0`}>
                      {item.type}
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="p-4 text-[12px] text-[#56635b]">Belum ada agenda</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
