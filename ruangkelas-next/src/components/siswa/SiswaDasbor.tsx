"use client";

import { formatSecondsMmSs, getToneClasses } from "@/lib/format";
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

  let activeModTitle: string | null = null;
  let activeLesson: SiswaLesson | null = null;
  if (heroCourse && heroCourse.modules.length > 0) {
    const flat = heroCourse.modules.flatMap((m) => m.lessons.map((l) => ({ mod: m, lesson: l })));
    const found =
      flat.find((item) => item.lesson.id === heroCourse.lastLessonId) ??
      flat.find((item) => !item.lesson.isLocked) ??
      flat[0];
    if (found) {
      activeModTitle = found.mod.title;
      activeLesson = found.lesson;
    }
  }

  const hasVideoResume = Boolean(
    activeLesson &&
      activeLesson.contentType === "video" &&
      activeLesson.lastVideoSeconds > 0 &&
      activeLesson.progressStatus !== "completed"
  );
  const ctaLabel = hasVideoResume && activeLesson
    ? `Lanjutkan video (${formatSecondsMmSs(activeLesson.lastVideoSeconds)})`
    : heroProg.done > 0 || (heroCourse && heroCourse.inProgressLessonIds.length > 0)
    ? "Lanjutkan materi"
    : "Mulai belajar";

  let activeCourses = 0;
  let completedCourses = 0;
  data.courses.forEach((c) => {
    if (getCourseProgress(c).isCompleted) completedCourses += 1;
    else activeCourses += 1;
  });
  const upcomingTasks = data.assignments.filter((a) => !a.submission).length;

  return (
    <div className="flex flex-col gap-[20px] md:gap-[24px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col gap-[5px] leading-[1.25] w-full">
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">{data.dateLabel}</p>
        <h1 className="font-bold text-[30px] md:text-[38px] leading-[1.25] text-[#1e2c25]">
          Halo, {data.user.name}!
        </h1>
        <p className="font-normal text-[14px] md:text-[15px] leading-[1.25] text-[#56635b]">
          Ini ringkasan kelas dan tugasmu minggu ini.
        </p>
      </div>

      {heroCourse && (
        <section className="chalk-banner rounded-[20px] p-[20px] md:p-[26px] lg:px-[32px] lg:py-[26px] flex items-center gap-[18px] lg:gap-[30px] w-full overflow-hidden">
          <div className="flex-1 min-w-0 flex flex-col gap-[12px] md:gap-[13px] items-start">
            <div className="flex flex-col gap-[7px] leading-[1.25] w-full">
              <p className="font-bold text-[11px] tracking-[1.21px] text-[#f7e49c] uppercase">LANJUT BELAJAR</p>
              <h2 className="font-bold text-[23px] md:text-[30px] leading-[1.25] text-white">{heroCourse.title}</h2>
              <p className="font-normal text-[13px] md:text-[14px] leading-[1.25] text-[#dce6dd]">
                {activeLesson && activeModTitle
                  ? `${activeModTitle} · ${activeLesson.title}${
                      hasVideoResume ? ` · Posisi ${formatSecondsMmSs(activeLesson.lastVideoSeconds)}` : ""
                    }`
                  : "Siap dimulai"}
              </p>
            </div>
            <div className="flex flex-col gap-[7px] w-full max-w-[420px]">
              <div className="flex items-center justify-between text-[12px] leading-[1.25]">
                <span className="font-medium text-[#dce6dd]">Progres kelas</span>
                <span className="font-bold text-[#f7e49c]">{heroProg.percent}%</span>
              </div>
              <div className="bg-[#3c5b4b] h-[6px] rounded-[4px] w-full overflow-hidden">
                <div
                  className="bg-[#f7e49c] h-[6px] rounded-[4px] transition-all duration-300"
                  style={{ width: `${heroProg.percent}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenCourse(heroCourse.id)}
              className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] leading-[1.25] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[10px] transition-colors cursor-pointer"
            >
              <span>{ctaLabel}</span>
              <img src="/assets/ikon-arrow-cta.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
            </button>
          </div>
          <img
            src="/assets/ilustrasi-modul-desktop.svg"
            width={290}
            height={204}
            className="svg-exact hidden lg:block shrink-0 w-[290px] h-[204px]"
            alt=""
          />
          <img
            src="/assets/ilustrasi-modul-tablet.svg"
            width={225}
            height={180}
            className="svg-exact hidden md:block lg:hidden shrink-0 w-[225px] h-[180px]"
            alt=""
          />
        </section>
      )}

      <section className="grid grid-cols-3 gap-[8px] md:gap-[14px] w-full">
        <button
          type="button"
          onClick={() => onOpenKelasTab("aktif")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[9px] py-[10px] min-h-[113px] flex flex-col items-start gap-[5px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#e5efe7] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-book.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-book-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">{activeCourses}</span>
            <span className="font-medium text-[10px] md:text-[13px] text-[#56635b]">Kelas aktif</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenKelasTab("selesai")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[9px] py-[10px] min-h-[113px] flex flex-col items-start gap-[5px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#eaf0dc] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-check.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-check-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">{completedCourses}</span>
            <span className="font-medium text-[10px] md:text-[13px] text-[#56635b]">Kelas selesai</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("tugas")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[9px] py-[10px] min-h-[113px] flex flex-col items-start gap-[5px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#faecd6] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-task.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-task-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">{upcomingTasks}</span>
            <span className="font-medium text-[10px] md:text-[13px] text-[#56635b]">Tugas mendatang</span>
          </div>
        </button>
      </section>

      {data.announcements.length > 0 && (
        <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-4 flex flex-col gap-2">
          <p className="font-bold text-[11px] tracking-[0.8px] uppercase text-[#214a38]">Pengumuman dari Guru</p>
          {data.announcements.slice(0, 2).map((a) => (
            <div key={a.id} className="p-3 rounded-[10px] bg-[#f3efe2] border border-[#dfd9c7]">
              <p className="text-[13px] font-semibold text-[#1e2c25]">{a.message}</p>
              <p className="text-[11px] text-[#56635b] mt-1">
                {a.authorName} · {a.courseTitle} · {a.createdAt}
              </p>
            </div>
          ))}
        </div>
      )}

      <section className="flex flex-col xl:flex-row gap-[20px] xl:gap-[24px] items-start w-full">
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[14px]">
          <div className="flex items-center justify-between gap-[8px] w-full">
            <div className="flex flex-col gap-[4px] leading-[1.25] min-w-0">
              <h2 className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">Kelas saya</h2>
              <p className="font-normal text-[12px] md:text-[13px] text-[#56635b]">Kelas yang Anda ikuti saat ini.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("kelas")}
              className="inline-flex items-center gap-[4px] shrink-0 font-bold text-[12px] leading-[1.25] text-[#214a38] hover:underline cursor-pointer"
            >
              <span>Semua kelas</span>
              <img src="/assets/ikon-arrow-link.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
            </button>
          </div>

          <div className="hidden md:grid md:grid-cols-3 gap-[12px] w-full">
            {data.courses.map((c) => {
              const prog = getCourseProgress(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCourse(c.id)}
                  className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden flex flex-col text-left hover:border-[#214a38]/50 transition-colors cursor-pointer"
                >
                  <div className="w-full flex items-center justify-center overflow-hidden" style={{ backgroundColor: c.coverBg }}>
                    <img src={c.motifDesktop} width={83} height={70} className="svg-exact w-[83px] h-[70px]" alt="" />
                  </div>
                  <div className="p-[14px] flex flex-col gap-[10px] w-full flex-1">
                    <div className="flex flex-col gap-[5px] w-full">
                      <p className="font-bold text-[10px] tracking-[0.8px] leading-[1.25] uppercase" style={{ color: c.catColor }}>
                        {c.category}
                      </p>
                      <p className="font-bold text-[15px] leading-[1.25] text-[#1e2c25] min-h-[38px]">{c.title}</p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] leading-[1.25] w-full">
                      <span className="font-medium text-[#56635b]">
                        {c.modules.length} modul · {prog.done}/{prog.total} pelajaran
                      </span>
                      <span className="font-bold text-[#214a38]">{prog.percent}%</span>
                    </div>
                    <div className="bg-[#e6e1d3] h-[5px] rounded-[4px] w-full overflow-hidden">
                      <div className="bg-[#214a38] h-[5px] rounded-[4px] transition-all duration-300" style={{ width: `${prog.percent}%` }} />
                    </div>
                    <div className="flex items-center gap-[5px] mt-auto pt-[1px]">
                      <span className="font-bold text-[12px] leading-[1.25] text-[#214a38]">Buka kelas</span>
                      <img src="/assets/ikon-chevron.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex md:hidden flex-col gap-[9px] w-full">
            {data.courses.map((c) => {
              const prog = getCourseProgress(c);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCourse(c.id)}
                  className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[12px] flex items-center gap-[12px] w-full text-left hover:border-[#214a38]/50 transition-colors cursor-pointer"
                >
                  <div className="w-[56px] h-[64px] rounded-[9px] shrink-0 flex items-center justify-center overflow-hidden" style={{ backgroundColor: c.coverBg }}>
                    <img src={c.motifMobile} width={41} height={34} className="svg-exact w-[41px] h-[34px]" alt="" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col gap-[6px]">
                    <div className="flex flex-col gap-[3px]">
                      <p className="font-bold text-[10px] tracking-[0.8px] leading-[1.25] uppercase" style={{ color: c.catColor }}>
                        {c.category}
                      </p>
                      <p className="font-bold text-[13px] leading-[1.25] text-[#1e2c25] truncate">{c.title}</p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] leading-[1.25]">
                      <span className="font-medium text-[#56635b]">
                        {c.modules.length} modul · {prog.done}/{prog.total} pelajaran
                      </span>
                      <span className="font-bold text-[#214a38]">{prog.percent}%</span>
                    </div>
                    <div className="bg-[#e6e1d3] h-[5px] rounded-[4px] w-full overflow-hidden">
                      <div className="bg-[#214a38] h-[5px] rounded-[4px]" style={{ width: `${prog.percent}%` }} />
                    </div>
                  </div>
                  <img src="/assets/ikon-chevron.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px] shrink-0" alt="" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="w-full xl:w-[340px] shrink-0 flex flex-col gap-[14px]">
          <div className="flex flex-col gap-[4px] leading-[1.25] w-full">
            <h2 className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">Agenda belajar</h2>
            <p className="font-normal text-[12px] md:text-[13px] text-[#56635b]">Jangan lewatkan tenggat dan kelas.</p>
          </div>
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[14px] py-[2px] w-full flex flex-col">
            {data.schedules.length > 0 ? (
              data.schedules.slice(0, 3).map((item, idx) => {
                const toneCls = getToneClasses(item.tone);
                return (
                  <div key={item.id}>
                    {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                    <button
                      type="button"
                      onClick={() => onNavigate("jadwal")}
                      className="flex items-center gap-[10px] py-[12px] w-full text-left hover:bg-[#f3efe2]/70 transition-colors rounded-[8px] cursor-pointer"
                    >
                      <div className={`${toneCls} w-[40px] shrink-0 rounded-[8px] px-[7px] py-[6px] flex flex-col items-center gap-px font-bold leading-[1.25]`}>
                        <span className="text-[15px]">{item.day}</span>
                        <span className="text-[8px]">{item.month}</span>
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-[4px] leading-[1.25]">
                        <p className="font-bold text-[13px] text-[#1e2c25] truncate">{item.title}</p>
                        <p className="font-medium text-[11px] text-[#56635b] truncate">{item.timeLabel}</p>
                      </div>
                      <span className={`${toneCls} px-[7px] py-[5px] rounded-[6px] font-semibold text-[10px] leading-[1.25] shrink-0`}>
                        {item.type}
                      </span>
                    </button>
                  </div>
                );
              })
            ) : (
              <p className="py-4 text-[12px] text-[#56635b]">Belum ada agenda belajar terdekat.</p>
            )}
            <button
              type="button"
              onClick={() => onNavigate("jadwal")}
              className="flex items-center gap-[7px] py-[12px] text-left font-bold text-[12px] leading-[1.25] text-[#214a38] hover:underline cursor-pointer"
            >
              <span>Lihat jadwal lengkap</span>
              <img src="/assets/ikon-arrow-link.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
