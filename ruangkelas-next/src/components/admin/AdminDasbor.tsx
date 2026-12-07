"use client";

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
    <div className="flex flex-col gap-[20px] md:gap-[24px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-[12px] w-full">
        <div className="flex flex-col gap-[5px] leading-[1.25] min-w-0">
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">{data.dateLabel}</p>
          <h1 className="font-bold text-[30px] md:text-[38px] leading-[1.25] text-[#1e2c25]">Halo, {data.user.name}!</h1>
          <p className="font-normal text-[14px] md:text-[15px] leading-[1.25] text-[#56635b]">
            Kelola seluruh akun pengguna, kelas, peserta, modul, dan aktivitas sistem.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenUserModal(null)}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] transition-colors cursor-pointer"
          >
            <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
            <span>Tambah user</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCourseModal(null)}
            className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38] text-[#1e2c25] font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] transition-colors cursor-pointer"
          >
            <span>+ Buat kelas</span>
          </button>
        </div>
      </div>

      <section className="chalk-banner rounded-[20px] p-[20px] md:p-[26px] lg:px-[32px] lg:py-[26px] flex items-center gap-[18px] w-full overflow-hidden">
        <div className="flex-1 min-w-0 flex flex-col gap-[10px] items-start">
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#f7e49c] uppercase">KONTROL SISTEM RUANGKELAS</p>
          <h2 className="font-bold text-[24px] md:text-[31px] leading-[1.25] text-white">
            {s.totalUsers} akun aktif · {s.totalCourses} kelas berjalan
          </h2>
          <p className="font-normal text-[13px] md:text-[14px] leading-[1.25] text-[#dce6dd]">
            {s.adminCount} Admin · {s.guruCount} Guru · {s.siswaCount} Siswa · {s.totalModules} Modul · {s.totalLessons} Pelajaran · {s.totalAssignments} Tugas
          </p>
          <div className="flex flex-wrap gap-2 mt-1">
            <button
              type="button"
              onClick={() => onNavigate("kelas")}
              className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] px-[14px] py-[10px] rounded-[10px] inline-flex items-center gap-[8px] transition-colors cursor-pointer"
            >
              <span>Kelola Pengguna</span>
              <img src="/assets/ikon-arrow-cta.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tugas")}
              className="bg-[#3c5b4b]/60 hover:bg-[#3c5b4b] text-white font-bold text-[13px] px-[14px] py-[10px] rounded-[10px] transition-colors cursor-pointer"
            >
              Kelola Kelas
            </button>
          </div>
        </div>
        <img
          src="/assets/motif-lembar-penilaian-desktop.svg"
          width={276}
          height={162}
          className="svg-exact hidden lg:block shrink-0 w-[276px] h-[162px]"
          alt=""
        />
      </section>

      <section className="grid grid-cols-3 gap-[8px] md:gap-[14px] w-full">
        <button
          type="button"
          onClick={() => onNavigate("kelas")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#eaecf5] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-people.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-people-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#1e2c25]">{s.totalUsers}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#56635b]">Total pengguna</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("tugas")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#e5efe7] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-book.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-book-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#1e2c25]">{s.totalCourses}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#56635b]">Total kelas</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("jadwal")}
          className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#214a38]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#faecd6] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-task.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-task-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#1e2c25]">{s.totalAssignments}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#56635b]">Tugas aktif</span>
          </div>
        </button>
      </section>

      <section className="flex flex-col xl:flex-row gap-[20px] xl:gap-[24px] items-start w-full">
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[14px]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">Daftar Pengguna</h2>
              <p className="text-[12px] md:text-[13px] text-[#56635b]">Akun terdaftar di database SQLite.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("kelas")}
              className="inline-flex items-center gap-[5px] font-bold text-[12px] text-[#214a38] hover:underline cursor-pointer"
            >
              <span>Semua pengguna</span>
              <img src="/assets/ikon-arrow-link-guru.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
            </button>
          </div>
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden flex flex-col w-full">
            {data.users.slice(0, 5).map((u, idx) => (
              <div key={u.id}>
                {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                <div className="flex items-center justify-between gap-3 px-[16px] py-[12px]">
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
                    className="px-3 py-1.5 rounded-[8px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full xl:w-[366px] shrink-0 flex flex-col gap-[14px]">
          <div>
            <h2 className="font-bold text-[20px] md:text-[23px] text-[#1e2c25]">Daftar Kelas</h2>
            <p className="text-[12px] md:text-[13px] text-[#56635b]">Klik kelas untuk kelola peserta &amp; modul.</p>
          </div>
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] overflow-hidden flex flex-col w-full">
            {data.courses.length > 0 ? (
              data.courses.slice(0, 5).map((c, idx) => (
                <div key={c.id}>
                  {idx > 0 && <div className="bg-[#dfd9c7] h-px w-full" />}
                  <button
                    type="button"
                    onClick={() => onSelectCourse(c.id)}
                    className="flex items-center gap-[10px] px-[14px] py-[11px] w-full text-left hover:bg-[#f3efe2] transition-colors cursor-pointer"
                  >
                    <div className="p-[9px] rounded-[9px] shrink-0" style={{ backgroundColor: c.coverBg }}>
                      <img src={c.icon} width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">{c.title}</p>
                      <p className="text-[11px] text-[#56635b] truncate">
                        {c.teacherShortName} · {c.studentCount} siswa · {c.moduleCount} modul · {c.lessonCount} pelajaran
                      </p>
                    </div>
                    <img src="/assets/ikon-chevron-guru.svg" width={16} height={16} className="svg-exact w-[16px] h-[16px] shrink-0" alt="" />
                  </button>
                </div>
              ))
            ) : (
              <div className="p-4 text-[12px] text-[#56635b]">Belum ada kelas.</div>
            )}
            <div className="bg-[#dfd9c7] h-px w-full" />
            <div className="px-[14px] py-[14px] md:px-[18px] md:py-[15px]">
              <button
                type="button"
                onClick={() => onNavigate("tugas")}
                className="inline-flex items-center gap-[5px] font-bold text-[12px] text-[#214a38] hover:underline cursor-pointer"
              >
                <span>Kelola semua kelas</span>
                <img src="/assets/ikon-arrow-link-guru.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
