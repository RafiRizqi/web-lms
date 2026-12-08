"use client";

import { getCourseProgress } from "./SiswaDasbor";
import { DashboardPageHeader } from "@/components/shared/DashboardUI";
import type { SiswaBootstrap } from "@/types/lms";

interface Props {
  data: SiswaBootstrap;
  tab: "aktif" | "selesai";
  onChangeTab: (tab: "aktif" | "selesai") => void;
  onOpenCourse: (courseId: string) => void;
}

export function SiswaKelas({ data, tab, onChangeTab, onOpenCourse }: Props) {
  let activeCount = 0;
  let completedCount = 0;
  data.courses.forEach((c) => {
    if (getCourseProgress(c).isCompleted) completedCount += 1;
    else activeCount += 1;
  });

  const filtered = data.courses.filter((c) => {
    const prog = getCourseProgress(c);
    return tab === "selesai" ? prog.isCompleted : !prog.isCompleted;
  });

  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <DashboardPageHeader
        icon="book"
        title="Kelas Saya"
        count={data.courses.length}
        actions={
          <div className="inline-flex bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] p-1 gap-1">
            <button
              type="button"
              onClick={() => onChangeTab("aktif")}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
                tab === "aktif" ? "bg-[#e5efe7] text-[#214a38]" : "text-[#56635b] hover:bg-[#f5f2e8]"
              }`}
            >
              Aktif ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => onChangeTab("selesai")}
              className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
                tab === "selesai" ? "bg-[#e5efe7] text-[#214a38]" : "text-[#56635b] hover:bg-[#f5f2e8]"
              }`}
            >
              Selesai ({completedCount})
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.length > 0 ? (
          filtered.map((c) => {
            const prog = getCourseProgress(c);
            const courseTasks = data.assignments.filter((a) => a.courseId === c.id);
            const pendingTasks = courseTasks.filter((a) => !a.submission).length;
            const discussionCount = data.discussions.filter((d) => d.courseId === c.id).length;

            return (
              <div
                key={c.id}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[15px] p-4 flex flex-col gap-3 hover:border-[#214a38]/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div
                    className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.coverBg }}
                  >
                    <img
                      src={c.icon}
                      width={20}
                      height={20}
                      loading="lazy"
                      decoding="async"
                      className="svg-exact w-[20px] h-[20px]"
                      alt=""
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="px-2 py-0.5 rounded-[6px] bg-[#f3efe2] font-bold text-[10px] tracking-[0.6px] uppercase"
                      style={{ color: c.catColor }}
                    >
                      {c.category}
                    </span>
                    {prog.isCompleted && (
                      <span className="bg-[#214a38] text-white text-[10px] font-bold px-2 py-0.5 rounded-[6px]">
                        Selesai
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-[15px] leading-[1.3] text-[#1e2c25]">{c.title}</h3>
                  <p className="text-[12px] text-[#56635b] mt-0.5">
                    {c.instructor} · {c.modules.length} modul
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-[#f3efe2] border border-[#dfd9c7] rounded-[10px] p-2 text-center">
                  <div className="flex flex-col">
                    <span className="font-bold text-[13px] text-[#1e2c25] tabular-nums">
                      {prog.done}/{prog.total}
                    </span>
                    <span className="text-[10px] text-[#56635b] font-medium">Materi</span>
                  </div>
                  <div className="flex flex-col border-x border-[#dfd9c7]">
                    <span className={`font-bold text-[13px] tabular-nums ${pendingTasks > 0 ? "text-[#8a541e]" : "text-[#1e2c25]"}`}>
                      {pendingTasks > 0 ? pendingTasks : courseTasks.length}
                    </span>
                    <span className="text-[10px] text-[#56635b] font-medium">Tugas</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-[13px] text-[#1e2c25] tabular-nums">{discussionCount}</span>
                    <span className="text-[10px] text-[#56635b] font-medium">Diskusi</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#56635b]">Progres</span>
                    <span className="font-bold text-[#214a38] tabular-nums">{prog.percent}%</span>
                  </div>
                  <div className="bg-[#e6e1d3] h-[5px] rounded-full w-full overflow-hidden">
                    <div className="bg-[#214a38] h-[5px] rounded-full transition-all duration-300" style={{ width: `${prog.percent}%` }} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenCourse(c.id)}
                  className="mt-auto inline-flex items-center justify-between w-full px-3.5 py-2.5 rounded-[10px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] transition-colors cursor-pointer"
                >
                  <span>Masuk</span>
                  <span>→</span>
                </button>
              </div>
            );
          })
        ) : (
          <div className="col-span-full bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-6 text-center text-[13px] text-[#56635b]">
            {tab === "selesai" ? "Belum ada kelas selesai" : "Belum ada kelas aktif"}
          </div>
        )}
      </div>
    </div>
  );
}
