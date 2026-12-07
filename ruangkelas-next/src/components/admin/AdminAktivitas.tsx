"use client";

import { apiFetch } from "@/lib/api";
import { ROLE_METADATA, VALID_ROLES } from "@/lib/rbac-policy";
import { RoleBadge } from "./AdminDasbor";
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

  async function handleToggleDiscussion(postId: string, field: "isPinned" | "isResolved", value: boolean) {
    try {
      await apiFetch(`/api/discussions/${encodeURIComponent(postId)}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: value }),
      });
      await onRefresh();
      onToast("Status diskusi diperbarui.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal memperbarui diskusi.");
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

      {/* Matriks Hak Akses RBAC (Kontrol Keseluruhan Web) */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="font-bold text-[17px] text-[#1e2c25]">Matriks Hak Akses (RBAC)</h2>
          <p className="text-[12px] text-[#56635b]">
            Pemisahan otorisasi ketat untuk peran Admin, Guru, dan Siswa pada portal &amp; API.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {VALID_ROLES.map((roleKey) => {
            const meta = ROLE_METADATA[roleKey];
            const activeCount =
              roleKey === "admin"
                ? data.stats.adminCount
                : roleKey === "guru"
                ? data.stats.guruCount
                : data.stats.siswaCount;
            return (
              <div
                key={roleKey}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RoleBadge role={roleKey} />
                    <code className="text-[11px] font-bold text-[#214a38] bg-[#f3efe2] px-2 py-0.5 rounded-[6px]">
                      {meta.portalPath}
                    </code>
                  </div>
                  <span className="text-[11px] font-bold text-[#56635b]">{activeCount} akun</span>
                </div>
                <p className="font-bold text-[13px] text-[#1e2c25]">{meta.scope}</p>
                <div className="flex flex-col gap-1 text-[11px] text-[#1e2c25]">
                  {meta.capabilities.map((cap, idx) => (
                    <p key={idx} className="leading-[1.4]">
                      <span className="text-[#214a38] font-bold mr-1">✓</span>
                      {cap}
                    </p>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#dfd9c7] flex flex-col gap-1 text-[11px] text-[#56635b] mt-auto">
                  {meta.restrictions.map((res, idx) => (
                    <p key={idx} className="leading-[1.4]">
                      <span className="text-rose-700 font-bold mr-1">✕</span>
                      {res}
                    </p>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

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

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-[17px] text-[#1e2c25]">
          Moderasi Diskusi Seluruh Kelas ({data.discussions.length})
        </h2>
        <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden">
          {data.discussions.length > 0 ? (
            data.discussions.map((d, idx) => (
              <div key={d.id}>
                {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {d.isPinned && (
                        <span className="px-2 py-0.5 rounded-[5px] bg-[#1c3529] text-[#f7e49c] font-bold text-[10px]">
                          Pin
                        </span>
                      )}
                      {d.isResolved && (
                        <span className="px-2 py-0.5 rounded-[5px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px]">
                          Terjawab
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-[#214a38]">{d.courseTitle}</span>
                    </div>
                    <p className="font-bold text-[13px] text-[#1e2c25] truncate mt-0.5">{d.title}</p>
                    <p className="text-[11px] text-[#56635b] truncate">
                      {d.authorName} ({d.authorRole}) · {d.replies.length} balasan · {d.createdAt}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleDiscussion(d.id, "isPinned", !d.isPinned)}
                      className="px-2.5 py-1.5 rounded-[8px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                    >
                      {d.isPinned ? "Lepas Pin" : "Pin"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleDiscussion(d.id, "isResolved", !d.isResolved)}
                      className="px-2.5 py-1.5 rounded-[8px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[11px] cursor-pointer"
                    >
                      {d.isResolved ? "Buka" : "Terjawab"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(`/api/discussions/${encodeURIComponent(d.id)}`, "Diskusi")}
                      className="px-2.5 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="p-4 text-[12px] text-[#56635b]">Belum ada topik diskusi.</p>
          )}
        </div>
      </section>
    </div>
  );
}
