"use client";

import {
  DashboardIcon,
  DashboardSectionHeader,
  DashboardStatCard,
} from "@/components/shared/DashboardUI";
import type { ActiveView, AdminBootstrap, Role } from "@/types/lms";

export function RoleBadge({ role }: { role: Role }) {
  if (role === "admin") {
    return <span className="px-2 py-0.5 rounded-[6px] bg-[#1c3529] text-[#f7e49c] font-bold text-[10px] uppercase">Admin</span>;
  }
  if (role === "guru") {
    return <span className="px-2 py-0.5 rounded-[6px] bg-[#e5efe7] text-[#214a38] font-bold text-[10px] uppercase">Guru</span>;
  }
  return <span className="px-2 py-0.5 rounded-[6px] bg-[#eaecf5] text-[#3f467a] font-bold text-[10px] uppercase">Siswa</span>;
}

interface Props {
  data: AdminBootstrap;
  onNavigate: (view: ActiveView) => void;
  onOpenUserModal: (userId: number | null) => void;
  onOpenCourseModal: (courseId: string | null) => void;
  onSelectCourse: (courseId: string) => void;
}

export function AdminDasbor({ data, onNavigate, onOpenUserModal, onOpenCourseModal, onSelectCourse }: Props) {
  const s = data.stats;
  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
        <div className="flex flex-col gap-1 leading-[1.25] min-w-0">
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">{data.dateLabel}</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.2] text-[#1e2c25]">
            Halo, {data.user.name}!
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenUserModal(null)}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Pengguna</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCourseModal(null)}
            className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38] text-[#1e2c25] font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Kelas</span>
          </button>
        </div>
      </div>

      <section className="chalk-banner rounded-[18px] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          <div className="inline-flex items-center gap-2">
            <span className="w-7 h-7 rounded-[8px] bg-[#f7e49c]/18 border border-[#f7e49c]/35 text-[#f7e49c] flex items-center justify-center shrink-0">
              <DashboardIcon name="shield" className="w-[15px] h-[15px]" />
            </span>
            <span className="font-bold text-[11px] tracking-[1.1px] text-[#f7e49c] uppercase">
              Sistem
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-[8px] bg-white/10 text-white font-bold text-[12px] tabular-nums">
              {s.adminCount} Admin
            </span>
            <span className="px-2.5 py-1 rounded-[8px] bg-white/10 text-white font-bold text-[12px] tabular-nums">
              {s.guruCount} Guru
            </span>
            <span className="px-2.5 py-1 rounded-[8px] bg-white/10 text-white font-bold text-[12px] tabular-nums">
              {s.siswaCount} Siswa
            </span>
            <span className="px-2.5 py-1 rounded-[8px] bg-white/10 text-[#f7e49c] font-bold text-[12px] tabular-nums">
              {s.totalLessons} Materi
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0 self-start md:self-center">
          <button
            type="button"
            onClick={() => onNavigate("kelas")}
            className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] px-4 py-2.5 rounded-[10px] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>Pengguna</span>
            <DashboardIcon name="arrowRight" className="w-[16px] h-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("tugas")}
            className="bg-[#3c5b4b]/60 hover:bg-[#3c5b4b] text-white font-bold text-[13px] px-4 py-2.5 rounded-[10px] transition-colors cursor-pointer"
          >
            Kelas
          </button>
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2.5 md:gap-3.5 w-full">
        <DashboardStatCard
          icon="users"
          iconBg="#eaecf5"
          iconColor="#3f467a"
          value={s.totalUsers}
          label="Pengguna"
          onClick={() => onNavigate("kelas")}
        />
        <DashboardStatCard
          icon="book"
          iconBg="#e5efe7"
          iconColor="#214a38"
          value={s.totalCourses}
          label="Kelas"
          onClick={() => onNavigate("tugas")}
        />
        <DashboardStatCard
          icon="task"
          iconBg="#faecd6"
          iconColor="#8a541e"
          value={s.totalAssignments}
          label="Tugas"
          onClick={() => onNavigate("jadwal")}
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start w-full">
        <div className="min-w-0 flex flex-col gap-3">
          <DashboardSectionHeader
            icon="users"
            title="Pengguna"
            count={s.totalUsers}
            actionLabel="Semua"
            onAction={() => onNavigate("kelas")}
          />
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
            {data.users.slice(0, 5).map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[9px] bg-[#f3efe2] border border-[#dfd9c7] text-[#214a38] font-bold text-[13px] flex items-center justify-center shrink-0">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">{u.fullName}</p>
                      <RoleBadge role={u.role} />
                    </div>
                    <p className="text-[11px] text-[#56635b] truncate">{u.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenUserModal(u.id)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[11px] shrink-0 transition-colors cursor-pointer"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 w-full">
          <DashboardSectionHeader
            icon="book"
            title="Kelas"
            count={s.totalCourses}
            actionLabel="Semua"
            onAction={() => onNavigate("tugas")}
          />
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
            {data.courses.length > 0 ? (
              data.courses.slice(0, 5).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCourse(c.id)}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 w-full text-left hover:bg-[#f3efe2] transition-colors cursor-pointer group"
                >
                  <div
                    className="w-9 h-9 rounded-[9px] shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: c.coverBg }}
                  >
                    <img src={c.icon} width={17} height={17} loading="lazy" decoding="async" className="svg-exact w-[17px] h-[17px]" alt="" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[13px] text-[#1e2c25] truncate">{c.title}</p>
                    <p className="text-[11px] text-[#56635b] truncate">
                      {c.teacherShortName} · {c.studentCount} siswa
                    </p>
                  </div>
                  <span className="text-[#56635b]/60 group-hover:text-[#214a38] shrink-0">
                    <DashboardIcon name="chevronRight" className="w-[16px] h-[16px]" />
                  </span>
                </button>
              ))
            ) : (
              <div className="p-4 text-[12px] text-[#56635b]">Belum ada kelas.</div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
