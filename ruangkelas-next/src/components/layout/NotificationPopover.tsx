"use client";

import type { ActiveView, BootstrapPayload } from "@/types/lms";

export interface NotifItem {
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
      title: "Status Database Aktif",
      detail: `${data.stats.totalUsers} pengguna (${data.stats.adminCount} admin, ${data.stats.guruCount} guru, ${data.stats.siswaCount} siswa) · ${data.stats.totalCourses} kelas.`,
      time: "Sistem",
      view: "kelas",
    });
    if (data.stats.totalSubmissions > 0) {
      list.push({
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
          title: `Tugas Belum Dikumpulkan: ${a.title}`,
          detail: `${a.courseTitle} · Tenggat ${a.dueLabel}`,
          time: "Tugas",
          view: "tugas",
          targetId: a.id,
        });
      } else if (a.submission.score !== null) {
        list.push({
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
  onSelect: (item: NotifItem) => void;
}

export function NotificationPopover({ items, onSelect }: Props) {
  return (
    <>
      <div className="px-4 py-3 border-b border-[#dfd9c7] flex items-center justify-between bg-[#fffdf8]">
        <span className="font-bold text-[14px] text-[#1e2c25]">Notifikasi</span>
        <span className="text-[11px] font-semibold text-[#56635b]">{items.length} info</span>
      </div>
      <div className="max-h-[340px] overflow-y-auto custom-scrollbar">
        {items.length > 0 ? (
          items.map((n, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelect(n)}
              className="w-full text-left p-3.5 border-b border-[#dfd9c7] last:border-b-0 bg-[#fffdf8] hover:bg-[#f3efe2] transition-colors block cursor-pointer"
            >
              <p className="font-bold text-[13px] text-[#1e2c25]">{n.title}</p>
              <p className="text-[12px] text-[#56635b] mt-0.5">{n.detail}</p>
              <p className="text-[11px] text-[#56635b]/80 mt-1">{n.time}</p>
            </button>
          ))
        ) : (
          <div className="p-4 text-[12px] text-[#56635b]">Belum ada pemberitahuan baru.</div>
        )}
      </div>
    </>
  );
}
