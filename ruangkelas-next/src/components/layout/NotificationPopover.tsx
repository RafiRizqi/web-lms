"use client";

import type { ActiveView, BootstrapPayload } from "@/types/lms";

export interface NotifItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  view: ActiveView;
  targetId?: string;
}

export function getNotifications(data: BootstrapPayload): NotifItem[] {
  const list: NotifItem[] = [];
  if (data.user.role === "admin" && "stats" in data) {
    list.push({
      id: `admin:db-status:${data.stats.totalUsers}-${data.stats.totalCourses}`,
      title: "Status Database Aktif",
      detail: `${data.stats.totalUsers} pengguna (${data.stats.adminCount} admin, ${data.stats.guruCount} guru, ${data.stats.siswaCount} siswa) · ${data.stats.totalCourses} kelas.`,
      time: "Sistem",
      view: "kelas",
    });
    if (data.stats.totalSubmissions > 0) {
      list.push({
        id: `admin:submissions:${data.stats.totalSubmissions}`,
        title: "Pengumpulan Tugas Tercatat",
        detail: `Total ${data.stats.totalSubmissions} pengumpulan tugas dari siswa.`,
        time: "Aktivitas",
        view: "jadwal",
      });
    }
  } else if (data.user.role === "guru" && "gradingQueue" in data) {
    for (const t of data.gradingQueue) {
      if (t.pendingCount > 0) {
        list.push({
          id: `guru:grading:${t.id}:${t.pendingCount}`,
          title: `${t.pendingCount} Pengumpulan Baru: ${t.title}`,
          detail: `Kelas ${t.courseTitle} menunggu penilaian Anda.`,
          time: "Perlu dinilai",
          view: "tugas",
          targetId: t.id,
        });
      }
    }
    for (const s of data.schedules) {
      list.push({
        id: `guru:schedule:${s.id}`,
        title: `Jadwal: ${s.title}`,
        detail: `${s.day} ${s.month} · ${s.timeLabel}`,
        time: s.type,
        view: "jadwal",
      });
    }
  } else if ("assignments" in data && "notes" in data) {
    for (const a of data.assignments) {
      if (!a.submission) {
        list.push({
          id: `siswa:assignment-due:${a.id}`,
          title: `Tugas Belum Dikumpulkan: ${a.title}`,
          detail: `${a.courseTitle} · Tenggat ${a.dueLabel}`,
          time: "Tugas",
          view: "tugas",
          targetId: a.id,
        });
      } else if (a.submission.score !== null) {
        list.push({
          id: `siswa:assignment-graded:${a.id}:${a.submission.score}:${a.submission.gradedAt ?? ""}`,
          title: `Nilai Keluar: ${a.title}`,
          detail: `Nilai kamu ${a.submission.score}/100${a.submission.feedback ? ` — ${a.submission.feedback}` : ""}`,
          time: a.submission.gradedAt || "Dinilai",
          view: "tugas",
          targetId: a.id,
        });
      }
    }
    for (const ann of data.announcements) {
      list.push({
        id: `siswa:announcement:${ann.id}`,
        title: `Pengumuman ${ann.courseTitle}`,
        detail: ann.message,
        time: ann.createdAt,
        view: "dasbor",
      });
    }
  }
  return list;
}

interface Props {
  items: NotifItem[];
  dismissedCount?: number;
  busy?: boolean;
  onSelect: (item: NotifItem) => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  onRestoreAll?: () => void;
}

export function NotificationPopover({
  items,
  dismissedCount = 0,
  busy = false,
  onSelect,
  onDismiss,
  onClearAll,
  onRestoreAll,
}: Props) {
  return (
    <>
      <div className="px-4 py-3 border-b border-[#dfd9c7] flex items-center justify-between gap-2 bg-[#fffdf8]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-[14px] text-[#1e2c25]">Notifikasi</span>
          <span className="text-[11px] font-semibold text-[#56635b]">{items.length} info</span>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            disabled={busy}
            aria-label="Hapus semua notifikasi"
            className="text-[11px] font-bold text-[#56635b] hover:text-rose-700 hover:bg-rose-50 px-2 py-1 rounded-[7px] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            Hapus semua
          </button>
        )}
      </div>
      <div className="max-h-[340px] overflow-y-auto custom-scrollbar">
        {items.length > 0 ? (
          items.map((n) => (
            <div
              key={n.id}
              className="flex items-start gap-2 p-3.5 border-b border-[#dfd9c7] last:border-b-0 bg-[#fffdf8] hover:bg-[#f3efe2] transition-colors group"
            >
              <button
                type="button"
                onClick={() => onSelect(n)}
                className="flex-1 min-w-0 text-left cursor-pointer"
              >
                <p className="font-bold text-[13px] text-[#1e2c25]">{n.title}</p>
                <p className="text-[12px] text-[#56635b] mt-0.5">{n.detail}</p>
                <p className="text-[11px] text-[#56635b]/80 mt-1">{n.time}</p>
              </button>
              <button
                type="button"
                onClick={() => onDismiss(n.id)}
                disabled={busy}
                aria-label={`Hapus notifikasi: ${n.title}`}
                title="Hapus notifikasi"
                className="shrink-0 p-1 rounded-[7px] text-[#56635b]/70 hover:text-rose-700 hover:bg-rose-100/70 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          ))
        ) : (
          <div className="p-4 text-[12px] text-[#56635b] flex items-center justify-between gap-2">
            <span>
              {dismissedCount > 0 ? "Semua notifikasi telah dibersihkan." : "Belum ada pemberitahuan baru."}
            </span>
            {dismissedCount > 0 && onRestoreAll && (
              <button
                type="button"
                onClick={onRestoreAll}
                disabled={busy}
                className="font-bold text-[#214a38] hover:underline disabled:opacity-50 cursor-pointer shrink-0"
              >
                Tampilkan lagi
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
