"use client";

import { useState } from "react";
import { getToneClasses } from "@/lib/format";
import type { SiswaBootstrap } from "@/types/lms";

interface Props {
  data: SiswaBootstrap;
  onOpenCourse: (courseId: string) => void;
}

const FILTERS = ["Semua", "Klinik", "Diskusi", "Review"];

export function SiswaJadwal({ data, onOpenCourse }: Props) {
  const [filter, setFilter] = useState("Semua");
  const items = data.schedules.filter((s) => filter === "Semua" || s.type === filter);

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div>
        <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">KALENDER BELAJAR</p>
        <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Jadwal &amp; Agenda</h1>
        <p className="text-[14px] text-[#56635b] mt-1">Jadwal kelas dan sesi bimbingan dari guru Anda.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3.5 py-2 rounded-[8px] text-[12px] font-semibold transition-colors cursor-pointer ${
              filter === f
                ? "bg-[#214a38] text-white"
                : "bg-[#fffdf8] border border-[#dfd9c7] text-[#56635b] hover:bg-[#f3efe2]"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {items.length > 0 ? (
          items.map((item) => {
            const toneCls = getToneClasses(item.tone);
            return (
              <div
                key={item.id}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-[14px] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`${toneCls} w-[46px] shrink-0 rounded-[10px] py-2 flex flex-col items-center font-bold leading-[1.2]`}>
                    <span className="text-[16px]">{item.day}</span>
                    <span className="text-[9px]">{item.month}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-[14px] text-[#1e2c25] truncate">{item.title}</h3>
                      <span className={`${toneCls} px-[7px] py-[3px] rounded-[6px] font-semibold text-[10px] shrink-0`}>
                        {item.type}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#56635b] mt-1">
                      {item.courseTitle} · {item.timeLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCourse(item.courseId)}
                  className="px-3.5 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] shrink-0 transition-colors cursor-pointer"
                >
                  Buka Kelas
                </button>
              </div>
            );
          })
        ) : (
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-6 text-center text-[13px] text-[#56635b]">
            Belum ada jadwal pada kategori ini.
          </div>
        )}
      </div>
    </div>
  );
}
