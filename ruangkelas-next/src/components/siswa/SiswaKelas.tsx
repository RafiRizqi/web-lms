"use client";

import { getCourseProgress } from "./SiswaDasbor";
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
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">KELAS TERDAFTAR</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#142c2b] mt-1">Kelas saya</h1>
          <p className="text-[14px] text-[#526965] mt-1">
            Pilih kelas untuk melihat modul materi, tugas, forum diskusi, dan pengumuman dalam satu ruang.
          </p>
        </div>
        <div className="inline-flex bg-white border border-[#dde8e4] rounded-[10px] p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => onChangeTab("aktif")}
            className={`px-3.5 py-2 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
              tab === "aktif" ? "bg-[#ddf1e9] text-[#11614f]" : "text-[#526965] hover:bg-[#f6f8f9]"
            }`}
          >
            Sedang dipelajari ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab("selesai")}
            className={`px-3.5 py-2 rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer ${
              tab === "selesai" ? "bg-[#ddf1e9] text-[#11614f]" : "text-[#526965] hover:bg-[#f6f8f9]"
            }`}
          >
            Selesai ({completedCount})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
        {filtered.length > 0 ? (
          filtered.map((c) => {
            const prog = getCourseProgress(c);
            const courseTasks = data.assignments.filter((a) => a.courseId === c.id);
            const pendingTasks = courseTasks.filter((a) => !a.submission).length;
            const discussionCount = data.discussions.filter((d) => d.courseId === c.id).length;
            const annCount = data.announcements.filter((a) => a.courseId === c.id).length;

            return (
              <div
                key={c.id}
                className="bg-white border border-[#dde8e4] rounded-[16px] overflow-hidden flex flex-col hover:border-[#11614f]/50 transition-colors"
              >
                <div className="w-full py-3.5 flex items-center justify-center relative" style={{ backgroundColor: c.coverBg }}>
                  <img src={c.motifDesktop} width={83} height={70} className="svg-exact w-[83px] h-[70px]" alt="" />
                  <span
                    className="absolute top-3 left-3 bg-white/90 px-2 py-0.5 rounded-[6px] font-bold text-[10px] tracking-[0.6px] uppercase"
                    style={{ color: c.catColor }}
                  >
                    {c.category}
                  </span>
                  {prog.isCompleted && (
                    <span className="absolute top-3 right-3 bg-[#11614f] text-white text-[10px] font-bold px-2.5 py-1 rounded-[6px]">
                      Selesai
                    </span>
                  )}
                </div>

                <div className="p-[16px] flex flex-col gap-[12px] flex-1">
                  <div>
                    <h3 className="font-bold text-[16px] leading-[1.25] text-[#142c2b]">{c.title}</h3>
                    <p className="text-[12px] text-[#526965] mt-1">
                      Pengajar: <strong className="text-[#142c2b]">{c.instructor}</strong> · {c.duration}
                    </p>
                  </div>

                  {/* Ringkasan Isi Kelas Sekilas */}
                  <div className="grid grid-cols-3 gap-1.5 bg-[#f7faf9] border border-[#dde8e4] rounded-[10px] p-2 text-center">
                    <div className="flex flex-col">
                      <span className="font-bold text-[13px] text-[#142c2b]">
                        {prog.done}/{prog.total}
                      </span>
                      <span className="text-[10px] text-[#526965] font-medium">Modul</span>
                    </div>
                    <div className="flex flex-col border-x border-[#dde8e4]">
                      <span className={`font-bold text-[13px] ${pendingTasks > 0 ? "text-[#805023]" : "text-[#142c2b]"}`}>
                        {pendingTasks > 0 ? `${pendingTasks} baru` : courseTasks.length}
                      </span>
                      <span className="text-[10px] text-[#526965] font-medium">Tugas</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-bold text-[13px] text-[#142c2b]">{discussionCount}</span>
                      <span className="text-[10px] text-[#526965] font-medium">Diskusi</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-[6px]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#526965]">
                        Progres belajar{annCount > 0 ? ` · ${annCount} pengumuman` : ""}
                      </span>
                      <span className="font-bold text-[#11614f]">{prog.percent}%</span>
                    </div>
                    <div className="bg-[#e6efec] h-[6px] rounded-[4px] w-full overflow-hidden">
                      <div className="bg-[#11614f] h-[6px] rounded-[4px] transition-all duration-300" style={{ width: `${prog.percent}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenCourse(c.id)}
                    className="mt-auto inline-flex items-center justify-between w-full px-[14px] py-[10px] rounded-[10px] bg-[#11614f] hover:bg-[#104339] text-white font-bold text-[12px] transition-colors cursor-pointer"
                  >
                    <span>Masuk Ruang Kelas</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full bg-white border border-[#dde8e4] rounded-[14px] p-8 text-center">
            <p className="font-bold text-[15px] text-[#142c2b]">
              {tab === "selesai" ? "Belum ada kelas yang selesai" : "Semua kelas sudah selesai!"}
            </p>
            <p className="text-[13px] text-[#526965] mt-1">
              {tab === "selesai"
                ? "Selesaikan seluruh modul pada kelas aktif untuk melihatnya di sini."
                : "Kerja bagus! Semua modul di kelas Anda telah tuntas."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
