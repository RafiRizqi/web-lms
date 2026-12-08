"use client";

import { getToneClasses } from "@/lib/format";
import {
  DashboardIcon,
  DashboardSectionHeader,
  DashboardStatCard,
} from "@/components/shared/DashboardUI";
import type { ActiveView, GuruBootstrap } from "@/types/lms";

interface Props {
  data: GuruBootstrap;
  onNavigate: (view: ActiveView) => void;
  onOpenClass: (classId: string) => void;
  onOpenTask: (taskId: string) => void;
  onCreateClass: () => void;
  onCreateTask: () => void;
}

export function GuruDasbor({ data, onNavigate, onOpenClass, onOpenTask, onCreateClass, onCreateTask }: Props) {
  let totalPending = 0;
  for (const t of data.gradingQueue) {
    totalPending += t.pendingCount;
  }
  const totalStudents = data.classes.reduce((sum, c) => sum + c.studentCount, 0);
  const queueTasks = data.gradingQueue.slice(0, 4);
  const topAgenda = data.schedules.slice(0, 3);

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
            onClick={onCreateClass}
            className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38] text-[#1e2c25] font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Kelas</span>
          </button>
          <button
            type="button"
            onClick={onCreateTask}
            className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <DashboardIcon name="plus" className="w-[15px] h-[15px]" />
            <span>Tugas</span>
          </button>
        </div>
      </div>

      <section className="chalk-banner rounded-[18px] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-7 h-7 rounded-[8px] bg-[#f7e49c]/18 border border-[#f7e49c]/35 text-[#f7e49c] flex items-center justify-center shrink-0">
              <DashboardIcon name="task" className="w-[15px] h-[15px]" />
            </span>
            <span className="font-bold text-[11px] tracking-[1.1px] text-[#f7e49c] uppercase">
              Penilaian
            </span>
          </div>
          <h2 className="font-bold text-[21px] md:text-[26px] leading-[1.25] text-white">
            {totalPending > 0 ? `${totalPending} menunggu nilai` : "Semua sudah dinilai"}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("tugas")}
          className="bg-[#f7e49c] hover:bg-[#ecd47e] text-[#1c3529] font-bold text-[13px] px-4 py-2.5 rounded-[10px] inline-flex items-center gap-2 transition-colors shrink-0 self-start md:self-center cursor-pointer"
        >
          <span>Antrean Penilaian</span>
          <DashboardIcon name="arrowRight" className="w-[16px] h-[16px]" />
        </button>
      </section>

      <section className="grid grid-cols-3 gap-2.5 md:gap-3.5 w-full">
        <DashboardStatCard
          icon="book"
          iconBg="#e5efe7"
          iconColor="#214a38"
          value={data.classes.length}
          label="Kelas"
          onClick={() => onNavigate("kelas")}
        />
        <DashboardStatCard
          icon="users"
          iconBg="#eaecf5"
          iconColor="#3f467a"
          value={totalStudents}
          label="Siswa"
          onClick={() => onNavigate("kelas")}
        />
        <DashboardStatCard
          icon="task"
          iconBg="#faecd6"
          iconColor="#8a541e"
          value={totalPending}
          label="Belum Dinilai"
          onClick={() => onNavigate("tugas")}
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start w-full">
        <div className="min-w-0 flex flex-col gap-3">
          <DashboardSectionHeader
            icon="task"
            title="Penilaian"
            count={data.gradingQueue.length}
            actionLabel="Semua"
            onAction={() => onNavigate("tugas")}
          />
          <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
            {queueTasks.length > 0 ? (
              queueTasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 px-4 py-3 w-full">
                  <div
                    className="w-9 h-9 rounded-[9px] shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: t.bg }}
                  >
                    <img src={t.iconDesktop} width={18} height={18} loading="lazy" decoding="async" className="svg-exact w-[18px] h-[18px]" alt="" />
                  </div>
                  <div className="flex-1 min-w-0 leading-[1.25]">
                    <p className="font-bold text-[13px] md:text-[14px] text-[#1e2c25] truncate">{t.title}</p>
                    <p className="font-medium text-[11px] text-[#56635b] truncate mt-0.5">{t.courseTitle}</p>
                  </div>
                  <span className="hidden sm:inline font-semibold text-[12px] text-[#1e2c25] shrink-0 tabular-nums">
                    {t.submitted}/{t.total}
                  </span>
                  <span className="shrink-0">
                    {t.pendingCount > 0 ? (
                      <span className="inline-flex items-center px-2 py-1 rounded-[7px] bg-[#faecd6] font-semibold text-[11px] text-[#8a541e]">
                        {t.pendingCount} baru
                      </span>
                    ) : t.submitted > 0 ? (
                      <span className="inline-flex items-center px-2 py-1 rounded-[7px] bg-[#e5efe7] font-semibold text-[11px] text-[#214a38]">
                        Selesai
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-1 rounded-[7px] bg-[#f5f2e8] font-semibold text-[11px] text-[#56635b]">
                        Kosong
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenTask(t.id)}
                    className="bg-[#e5efe7] hover:bg-[#d5e5d8] h-[34px] px-3 rounded-[8px] shrink-0 flex items-center justify-center font-bold text-[12px] text-[#214a38] transition-colors cursor-pointer"
                  >
                    Nilai
                  </button>
                </div>
              ))
            ) : (
              <div className="p-5 text-center text-[13px] text-[#56635b]">Belum ada tugas.</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-5 items-start w-full">
          <div className="flex flex-col gap-3 w-full">
            <DashboardSectionHeader
              icon="book"
              title="Kelas"
              count={data.classes.length}
              actionLabel="Kelola"
              onAction={() => onNavigate("kelas")}
            />
            <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
              {data.classes.length > 0 ? (
                data.classes.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onOpenClass(cls.id)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 w-full text-left hover:bg-[#f3efe2] transition-colors cursor-pointer group"
                  >
                    <div
                      className="w-9 h-9 rounded-[9px] shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: cls.coverBg }}
                    >
                      <img src={cls.icon} width={17} height={17} loading="lazy" decoding="async" className="svg-exact w-[17px] h-[17px]" alt="" />
                    </div>
                    <div className="flex-1 min-w-0 leading-[1.25]">
                      <p className="font-bold text-[13px] text-[#1e2c25] truncate">{cls.title}</p>
                      <p className="font-medium text-[11px] text-[#56635b] mt-0.5">{cls.studentCount} siswa</p>
                    </div>
                    <span className="text-[#56635b]/60 group-hover:text-[#214a38] shrink-0">
                      <DashboardIcon name="chevronRight" className="w-[16px] h-[16px]" />
                    </span>
                  </button>
                ))
              ) : (
                <div className="p-4 flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[#56635b]">Belum ada kelas</span>
                  <button
                    type="button"
                    onClick={onCreateClass}
                    className="px-2.5 py-1 rounded-[7px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] cursor-pointer"
                  >
                    + Kelas
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 w-full">
            <DashboardSectionHeader
              icon="calendar"
              title="Agenda"
              actionLabel="Jadwal"
              onAction={() => onNavigate("jadwal")}
            />
            <div className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] divide-y divide-[#dfd9c7] overflow-hidden w-full">
              {topAgenda.length > 0 ? (
                topAgenda.map((item) => {
                  const toneCls = getToneClasses(item.tone);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate("jadwal")}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 w-full text-left hover:bg-[#f3efe2] transition-colors cursor-pointer"
                    >
                      <div
                        className={`${toneCls} w-[38px] shrink-0 rounded-[8px] py-1.5 flex flex-col items-center font-bold leading-[1.15]`}
                      >
                        <span className="text-[14px] tabular-nums">{item.day}</span>
                        <span className="text-[8px] uppercase">{item.month}</span>
                      </div>
                      <div className="flex-1 min-w-0 leading-[1.25]">
                        <p className="font-bold text-[13px] text-[#1e2c25] truncate">{item.title}</p>
                        <p className="font-medium text-[11px] text-[#56635b] truncate mt-0.5">{item.timeLabel}</p>
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="p-4 text-[12px] text-[#56635b]">Belum ada jadwal</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
