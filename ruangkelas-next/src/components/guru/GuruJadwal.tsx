"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { getToneClasses } from "@/lib/format";
import { DashboardIcon, DashboardPageHeader } from "@/components/shared/DashboardUI";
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
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <DashboardPageHeader
        icon="calendar"
        title="Jadwal"
        count={items.length}
        actions={
          <button
            type="button"
            onClick={onCreateSchedule}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Jadwal</span>
          </button>
        }
      />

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

      <div className="flex flex-col gap-2.5">
        {items.length > 0 ? (
          items.map((item) => {
            const toneCls = getToneClasses(item.tone);
            return (
              <div
                key={item.id}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-3.5 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`${toneCls} w-[42px] shrink-0 rounded-[9px] py-1.5 flex flex-col items-center font-bold leading-[1.15]`}>
                    <span className="text-[15px] tabular-nums">{item.day}</span>
                    <span className="text-[8px] uppercase">{item.month}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-[14px] text-[#1e2c25] truncate">{item.title}</h3>
                      <span className={`${toneCls} px-2 py-0.5 rounded-[6px] font-semibold text-[10px] shrink-0`}>
                        {item.type}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#56635b] truncate mt-0.5">
                      {item.courseTitle} · {item.timeLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenClass(item.courseId)}
                    className="px-3 py-2 rounded-[9px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[12px] transition-colors cursor-pointer"
                  >
                    Kelas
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
            Belum ada jadwal
          </div>
        )}
      </div>
    </div>
  );
}
