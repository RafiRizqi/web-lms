"use client";

import { apiFetch } from "@/lib/api";
import type { AdminBootstrap } from "@/types/lms";

interface Props {
  data: AdminBootstrap;
  onRefresh: () => Promise<void>;
  onResetComplete: () => void;
  onToast: (msg: string) => void;
}

export function AdminAktivitas({ data, onRefresh, onResetComplete, onToast }: Props) {
  async function handleDelete(url: string, label: string) {
    if (!confirm(`Hapus ${label} ini?`)) return;
    try {
      await apiFetch(url, { method: "DELETE" });
      await onRefresh();
      onToast(`${label} berhasil dihapus.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : `Gagal menghapus ${label}.`);
    }
  }

  async function handleReset() {
    if (!confirm("Reset seluruh database ke kondisi awal (1 Admin, 1 Guru, 1 Siswa, 1 Kelas)? Anda akan diminta login ulang.")) {
      return;
    }
    try {
      await apiFetch("/api/admin/reset", { method: "POST" });
      onToast("Database berhasil di-reset ke kondisi awal.");
      onResetComplete();
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mereset database.");
    }
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">PENGAWASAN SISTEM</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">
            Aktivitas &amp; Pemeliharaan
          </h1>
          <p className="text-[14px] text-[#56635b] mt-1">
            Moderasi tugas, jadwal, pengumuman, atau reset database ke kondisi awal.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="px-4 py-2.5 rounded-[10px] border border-rose-200 bg-[#fffdf8] hover:bg-rose-50 text-rose-700 font-bold text-[12px] self-start transition-colors cursor-pointer"
        >
          Reset Database ke Awal
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px]">
        <section className="flex flex-col gap-3">
          <h2 className="font-bold text-[17px] text-[#1e2c25]">Semua Tugas ({data.assignments.length})</h2>
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden">
            {data.assignments.length > 0 ? (
              data.assignments.map((a, idx) => (
                <div key={a.id}>
                  {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">{a.title}</p>
                      <p className="text-[11px] text-[#56635b] truncate">
                        {a.courseTitle} · Dibuat oleh {a.creatorName} · {a.submissionCount} pengumpulan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(`/api/admin/assignments/${encodeURIComponent(a.id)}`, "Tugas")}
                      className="px-3 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-[12px] text-[#56635b]">Belum ada tugas.</p>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-bold text-[17px] text-[#1e2c25]">Semua Jadwal ({data.schedules.length})</h2>
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden">
            {data.schedules.length > 0 ? (
              data.schedules.map((s, idx) => (
                <div key={s.id}>
                  {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">
                        {s.day} {s.month} — {s.title}
                      </p>
                      <p className="text-[11px] text-[#56635b] truncate">
                        {s.courseTitle} · {s.timeLabel} ({s.type})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(`/api/admin/schedules/${encodeURIComponent(s.id)}`, "Jadwal")}
                      className="px-3 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="p-4 text-[12px] text-[#56635b]">Belum ada jadwal.</p>
            )}
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[17px] text-[#1e2c25]">Semua Pengumuman ({data.announcements.length})</h2>
        <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden">
          {data.announcements.length > 0 ? (
            data.announcements.map((a, idx) => (
              <div key={a.id}>
                {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[13px] text-[#1e2c25]">{a.message}</p>
                    <p className="text-[11px] text-[#56635b]">
                      {a.authorName} · {a.courseTitle} · {a.createdAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(`/api/admin/announcements/${a.id}`, "Pengumuman")}
                    className="px-3 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="p-4 text-[12px] text-[#56635b]">Belum ada pengumuman.</p>
          )}
        </div>
      </section>
    </div>
  );
}
