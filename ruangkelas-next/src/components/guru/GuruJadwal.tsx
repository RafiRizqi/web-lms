"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { getToneClasses } from "@/lib/format";
import type { GuruBootstrap } from "@/types/lms";

interface Props {
  data: GuruBootstrap;
  onOpenClass: (classId: string) => void;
  onCreateSchedule: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const FILTERS = ["Semua", "Klinik", "Diskusi", "Review"];

export function GuruJadwal({ data, onOpenClass, onCreateSchedule, onRefresh, onToast }: Props) {
  const [filter, setFilter] = useState("Semua");
  const items = data.schedules.filter((s) => filter === "Semua" || s.type === filter);

  async function handleDelete(id: string) {
    if (!confirm("Hapus jadwal ini?")) return;
    try {
      await apiFetch(`/api/guru/schedules/${encodeURIComponent(id)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Jadwal dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus jadwal.");
    }
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">KALENDER MENGAJAR</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Jadwal Mengajar</h1>
          <p className="text-[14px] text-[#56635b] mt-1">Kelola jadwal sesi klinik, diskusi, dan peninjauan tugas.</p>
        </div>
        <button
          type="button"
          onClick={onCreateSchedule}
          className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] self-start transition-colors cursor-pointer"
        >
          <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          <span>Tambah jadwal</span>
        </button>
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
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenClass(item.courseId)}
                    className="px-3.5 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] transition-colors cursor-pointer"
                  >
                    Lihat Kelas
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="px-3 py-2 rounded-[9px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[12px] transition-colors cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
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
